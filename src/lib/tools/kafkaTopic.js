// Kafka topic config generator — pure engine.
// Throughput/retention/durability inputs -> kafka-topics.sh command, topic
// config properties, matching producer settings, storage estimate and the
// durability guardrails (acks=all is meaningless without min.insync.replicas,
// and min ISR == RF trades availability for durability).

const num = (v, fallback = NaN) => (v === '' || v == null ? fallback : Number(v));

export function generateKafkaTopic(input = {}) {
  const v = {
    topic: 'orders.events.v1', partitions: 12, replicationFactor: 3, brokers: 3,
    retentionHours: 168, segmentMB: 1024, cleanupPolicy: 'delete',
    minInsyncReplicas: 2, acks: 'all', messagesPerSec: 5000, avgMessageKB: 2,
    maxMessageKB: 1024, compression: 'lz4', compressionRatio: 0.35,
    deleteRetentionHours: 24, ...input,
  };
  const errors = []; const warnings = [];
  const topic = String(v.topic || '').trim();
  const partitions = num(v.partitions); const rf = num(v.replicationFactor);
  const brokers = num(v.brokers); const minIsr = num(v.minInsyncReplicas);
  const retentionHours = num(v.retentionHours); const segmentMB = num(v.segmentMB);
  const mps = num(v.messagesPerSec); const avgKB = num(v.avgMessageKB);
  const maxKB = num(v.maxMessageKB); const ratio = num(v.compressionRatio, 1);

  if (!topic) errors.push('Topic name is required.');
  else if (!/^[a-zA-Z0-9._-]+$/.test(topic) || topic.length > 249) {
    errors.push('Topic names allow only letters, digits, dot, underscore and hyphen, max 249 characters.');
  } else {
    if (topic.includes('.') && topic.includes('_')) warnings.push('Topic name mixes "." and "_": Kafka metrics replace both with "_" internally, so orders.events and orders_events can collide in monitoring. Pick one separator.');
    if (/[A-Z]/.test(topic)) warnings.push('Uppercase in the topic name invites case-sensitivity bugs across clients and ACLs; lowercase dotted names (orders.events.v1) are the common convention.');
  }
  if (!Number.isInteger(partitions) || partitions < 1) errors.push('Partitions must be a whole number of at least 1.');
  if (!Number.isInteger(rf) || rf < 1) errors.push('Replication factor must be a whole number of at least 1.');
  if (!Number.isInteger(brokers) || brokers < 1) errors.push('Broker count must be a whole number of at least 1.');
  if (rf > brokers) errors.push(`Replication factor ${rf} exceeds the ${brokers} broker(s) — topic creation will fail.`);
  if (!Number.isInteger(minIsr) || minIsr < 1) errors.push('min.insync.replicas must be a whole number of at least 1.');
  if (minIsr > rf) errors.push(`min.insync.replicas (${minIsr}) cannot exceed replication factor (${rf}); every acks=all produce would fail.`);
  if (!(retentionHours === -1 || retentionHours > 0)) errors.push('Retention must be positive hours, or -1 for infinite (compacted/state topics).');
  if (!(segmentMB > 0)) errors.push('Segment size must be positive MB.');
  if (!(mps >= 0) || !(avgKB > 0)) errors.push('Throughput needs messages/sec ≥ 0 and average message size > 0 KB.');
  if (!(maxKB > 0)) errors.push('Max message size must be positive KB.');
  if (!(ratio > 0 && ratio <= 1)) errors.push('Compression ratio must be between 0 and 1 (compressed ÷ raw; 0.35 is typical for JSON with lz4/zstd).');
  if (!['delete', 'compact', 'delete,compact'].includes(v.cleanupPolicy)) errors.push('Cleanup policy must be delete, compact, or delete,compact.');
  if (!['all', '1', '0'].includes(String(v.acks))) errors.push('Producer acks must be all, 1 or 0.');
  if (errors.length) return { errors, warnings };

  const acks = String(v.acks);
  const compacted = v.cleanupPolicy.includes('compact');
  if (rf === 1) warnings.push('Replication factor 1: one broker disk failure loses the topic. Fine for dev, never for data you cannot replay.');
  if (acks === 'all' && minIsr === 1) warnings.push('acks=all with min.insync.replicas=1 is durability theatre: the leader alone can acknowledge, so a leader crash before replication still loses acknowledged writes. Set min ISR to RF-1 (usually 2 of 3).');
  if (acks === '1') warnings.push('acks=1 acknowledges after the leader writes, before followers replicate — a leader crash can lose acknowledged messages. Use acks=all + min.insync.replicas=2 for orders/payments-grade data.');
  if (acks === '0') warnings.push('acks=0 is fire-and-forget: the producer never learns about failures. Only for metrics you can afford to drop.');
  if (minIsr === rf && rf > 1) warnings.push(`min.insync.replicas = replication factor (${rf}): losing any one replica makes acks=all produces fail. Maximum durability, minimum availability — RF-1 is the usual balance.`);
  if (retentionHours === -1 && !compacted) warnings.push('Infinite retention with cleanup.policy=delete grows forever. That is only sane with compaction (state/changelog topics) or a hard external archival plan.');
  if (compacted && retentionHours !== -1 && v.cleanupPolicy === 'compact') warnings.push('cleanup.policy=compact ignores retention.ms for keyed records (the latest value per key is kept); retention only applies via delete.retention.ms for tombstones. Use delete,compact if you want both bounds.');
  if (maxKB > 1024) warnings.push(`max.message.bytes of ${maxKB} KB exceeds the 1 MB broker default: you must also raise message.max.bytes on brokers, max.request.size on producers and fetch limits on consumers, or large records fail at a different hop. Consider a claim-check pattern (payload in object storage, pointer in Kafka) past ~1 MB.`);
  if (avgKB > maxKB) warnings.push('Average message size exceeds max message size — most produces would be rejected. Check the units (KB).');
  if (partitions > 1000) warnings.push('Over 1,000 partitions on one topic strains controller metadata, leader election and consumer rebalances. Justify it with measured per-partition throughput.');
  if (partitions === 1) warnings.push('One partition = one consumer at a time and no parallelism headroom. Correct only when strict global ordering matters more than throughput.');

  const retentionMs = retentionHours === -1 ? -1 : Math.round(retentionHours * 3600 * 1000);
  const segmentBytes = Math.round(segmentMB * 1024 * 1024);
  const maxMessageBytes = Math.round(maxKB * 1024);
  const deleteRetentionMs = Math.round(num(v.deleteRetentionHours, 24) * 3600 * 1000);

  const rawMBps = (mps * avgKB) / 1024;
  const storedMBps = rawMBps * ratio;
  const retentionSec = retentionHours === -1 ? null : retentionHours * 3600;
  const storageGB = retentionSec == null ? null
    : (storedMBps * retentionSec * rf) / 1024;
  const perPartitionMBps = storedMBps / partitions;
  const segmentRollHours = perPartitionMBps > 0 ? segmentMB / perPartitionMBps / 3600 : null;
  if (segmentRollHours != null && retentionHours > 0 && segmentRollHours > retentionHours) {
    warnings.push(`A ${segmentMB} MB segment takes ~${segmentRollHours.toFixed(1)}h to fill per partition, longer than the ${retentionHours}h retention — deletion only happens on closed segments, so data lives longer than retention.ms suggests. Lower segment.bytes or set segment.ms.`);
  }

  const config = {
    'cleanup.policy': v.cleanupPolicy,
    'retention.ms': retentionMs,
    'segment.bytes': segmentBytes,
    'min.insync.replicas': minIsr,
    'max.message.bytes': maxMessageBytes,
    'unclean.leader.election.enable': false,
    ...(compacted ? { 'delete.retention.ms': deleteRetentionMs } : {}),
  };
  const configFlags = Object.entries(config).map(([k, val]) => `--config ${k}=${val}`).join(' \\\n  ');
  const createCommand = [
    `kafka-topics.sh --bootstrap-server <BROKERS> --create \\`,
    `  --topic ${topic} --partitions ${partitions} --replication-factor ${rf} \\`,
    `  ${configFlags}`,
  ].join('\n');
  const alterCommand = `kafka-configs.sh --bootstrap-server <BROKERS> --entity-type topics --entity-name ${topic} --alter --add-config ${Object.entries(config).map(([k, val]) => `${k}=${val}`).join(',')}`;
  const topicProperties = Object.entries(config).map(([k, val]) => `${k}=${val}`).join('\n');
  const producerProperties = [
    `acks=${acks}`,
    'enable.idempotence=true',
    `compression.type=${v.compression}`,
    `max.request.size=${Math.max(maxMessageBytes, 1048576)}`,
    'linger.ms=20',
    'batch.size=65536',
    '# retries default is effectively unbounded with delivery.timeout.ms bounding total time',
  ].join('\n');
  const durability = acks === 'all' && minIsr >= 2
    ? `Survives ${rf - minIsr} replica loss(es) without losing acknowledged writes; produces block/fail below ${minIsr} in-sync replicas.`
    : acks === 'all'
      ? 'Acknowledged writes can still be lost if the leader dies before replicating (min ISR too low).'
      : 'Acknowledged writes are not guaranteed replicated; expect some loss on broker failure.';

  return {
    errors: [], warnings, topic, partitions, replicationFactor: rf, minInsyncReplicas: minIsr,
    retentionMs, segmentBytes, maxMessageBytes, config,
    createCommand, alterCommand, topicProperties, producerProperties, durability,
    estimates: {
      rawMBps: +rawMBps.toFixed(2), storedMBps: +storedMBps.toFixed(2),
      perPartitionMBps: +perPartitionMBps.toFixed(3),
      storageGB: storageGB == null ? null : +storageGB.toFixed(1),
      storagePerBrokerGB: storageGB == null ? null : +(storageGB / brokers).toFixed(1),
      segmentRollHours: segmentRollHours == null ? null : +segmentRollHours.toFixed(1),
      note: 'Estimate from your throughput × retention × replication factor × compression ratio. Actual disk also carries indexes and segment overhead; compacted topics size by distinct keys, not retention.',
    },
  };
}

export const KAFKA_TOPIC_PRESETS = [
  { label: 'Orders (durable)', v: { topic: 'orders.events.v1', partitions: 12, replicationFactor: 3, brokers: 3, retentionHours: 168, segmentMB: 1024, cleanupPolicy: 'delete', minInsyncReplicas: 2, acks: 'all', messagesPerSec: 5000, avgMessageKB: 2, maxMessageKB: 1024, compression: 'lz4', compressionRatio: 0.35, deleteRetentionHours: 24 } },
  { label: 'Clickstream (loss-tolerant)', v: { topic: 'clickstream.raw.v1', partitions: 48, replicationFactor: 3, brokers: 6, retentionHours: 72, segmentMB: 1024, cleanupPolicy: 'delete', minInsyncReplicas: 1, acks: '1', messagesPerSec: 60000, avgMessageKB: 0.5, maxMessageKB: 256, compression: 'zstd', compressionRatio: 0.25, deleteRetentionHours: 24 } },
  { label: 'CDC changelog (compacted)', v: { topic: 'customers.cdc.v1', partitions: 6, replicationFactor: 3, brokers: 3, retentionHours: -1, segmentMB: 512, cleanupPolicy: 'compact', minInsyncReplicas: 2, acks: 'all', messagesPerSec: 800, avgMessageKB: 1.5, maxMessageKB: 1024, compression: 'lz4', compressionRatio: 0.4, deleteRetentionHours: 168 } },
  { label: 'Durability trap (acks=all, ISR 1)', v: { topic: 'payments.events.v1', partitions: 6, replicationFactor: 3, brokers: 3, retentionHours: 720, segmentMB: 1024, cleanupPolicy: 'delete', minInsyncReplicas: 1, acks: 'all', messagesPerSec: 400, avgMessageKB: 3, maxMessageKB: 1024, compression: 'lz4', compressionRatio: 0.35, deleteRetentionHours: 24 } },
];
