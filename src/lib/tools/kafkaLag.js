// Kafka consumer-lag catch-up maths. Pure functions, no I/O.
// Model: lag shrinks at (total consume rate - produce rate). Parallelism is
// capped by partition count: in one consumer group a partition is read by at
// most one consumer, so consumers beyond the partition count sit idle.

export function formatDuration(seconds) {
  if (!Number.isFinite(seconds)) return 'never (at current rates)';
  if (seconds <= 0) return 'already caught up';
  const units = [[86400, 'day'], [3600, 'hour'], [60, 'minute'], [1, 'second']];
  const parts = [];
  let rest = Math.round(seconds);
  for (const [size, label] of units) {
    const n = Math.floor(rest / size);
    if (n > 0) { parts.push(`${n} ${label}${n === 1 ? '' : 's'}`); rest -= n * size; }
    if (parts.length === 2) break;
  }
  return parts.join(' ');
}

export function computeKafkaLag(input = {}) {
  const errors = [];
  const num = (key, { min = 0, integer = false } = {}) => {
    const v = Number(input[key]);
    if (!Number.isFinite(v)) { errors.push(`${key} must be a number.`); return 0; }
    if (v < min) errors.push(`${key} must be at least ${min}.`);
    return integer ? Math.round(v) : v;
  };
  const lag = num('lag');
  const produceRate = num('produceRate');            // msgs/sec into the topic
  const perConsumerRate = num('perConsumerRate');    // msgs/sec one consumer drains
  const consumers = num('consumers', { min: 1, integer: true });
  const partitions = num('partitions', { min: 1, integer: true });
  const targetHours = input.targetHours === '' || input.targetHours == null
    ? null : num('targetHours', { min: 0.001 });
  const hottestPartitionLag = input.hottestPartitionLag === '' || input.hottestPartitionLag == null
    ? null : num('hottestPartitionLag');
  if (perConsumerRate <= 0) errors.push('perConsumerRate must be greater than 0 — measure one consumer doing its real work, not an idle poll loop.');
  if (hottestPartitionLag != null && hottestPartitionLag > lag && lag > 0) {
    errors.push('hottestPartitionLag cannot exceed total lag.');
  }
  if (errors.length) return { errors };

  const effectiveConsumers = Math.min(consumers, partitions);
  const idleConsumers = Math.max(0, consumers - partitions);
  const totalConsumeRate = effectiveConsumers * perConsumerRate;
  const netDrainRate = totalConsumeRate - produceRate;
  const catchUpSeconds = lag === 0 ? 0 : netDrainRate > 0 ? lag / netDrainRate : Infinity;
  const lagAfterOneHour = Math.max(0, lag - netDrainRate * 3600);
  const growing = lag > 0 && netDrainRate <= 0;

  // Consumers needed to clear lag within target, still producing meanwhile:
  // need totalConsume >= produceRate + lag/targetSeconds.
  let required = null;
  if (targetHours != null) {
    const needRate = produceRate + (lag === 0 ? 0 : lag / (targetHours * 3600));
    const requiredConsumers = Math.max(1, Math.ceil(needRate / perConsumerRate));
    required = {
      targetHours,
      requiredConsumers,
      feasibleWithPartitions: requiredConsumers <= partitions,
      partitionsNeeded: Math.max(partitions, requiredConsumers),
      shortfall: Math.max(0, requiredConsumers - partitions),
    };
  }

  // Hottest-partition bottleneck: that partition gets one consumer and, as a
  // first approximation, an even share of production. Skewed keys make the
  // real share larger, so this is a floor, not a promise.
  let hottest = null;
  if (hottestPartitionLag != null && hottestPartitionLag > 0) {
    const produceShare = produceRate / partitions;
    const net = perConsumerRate - produceShare;
    hottest = {
      lag: hottestPartitionLag,
      shareOfLagPct: lag > 0 ? (hottestPartitionLag / lag) * 100 : 0,
      evenShareLag: lag / partitions,
      catchUpSeconds: net > 0 ? hottestPartitionLag / net : Infinity,
      dominates: net > 0 && hottestPartitionLag / net > catchUpSeconds,
    };
  }

  const verdict = lag === 0
    ? 'No lag. The group is at the head of the topic.'
    : growing
      ? `Lag is growing by ${Math.abs(netDrainRate).toLocaleString()} msgs/sec. Adding consumers helps only up to ${partitions} (the partition count); beyond that you must raise per-consumer throughput, add partitions, or slow production.`
      : `Catches up in ${formatDuration(catchUpSeconds)} at a net drain of ${netDrainRate.toLocaleString()} msgs/sec${idleConsumers ? `, with ${idleConsumers} consumer(s) idle beyond the partition ceiling` : ''}.`;

  return {
    errors: [], lag, produceRate, perConsumerRate, consumers, partitions,
    effectiveConsumers, idleConsumers, totalConsumeRate, netDrainRate,
    catchUpSeconds, catchUpLabel: formatDuration(catchUpSeconds),
    lagAfterOneHour, growing, required, hottest, verdict,
  };
}
