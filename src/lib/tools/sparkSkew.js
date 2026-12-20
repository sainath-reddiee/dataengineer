// Spark skew & shuffle estimator. Heuristic model, labelled as such:
// assumes the shuffle side is the stated size and keys distribute as stated.
// It cannot see your DAG, compression, or AQE runtime coalescing.
const num = (x, d = 0) => { const n = Number(x); return Number.isFinite(n) ? n : d; };
export function estimateSkew(v) {
  const errors = [];
  const totalGB = num(v.totalGB), rowsM = num(v.rowsMillions), distinctKeys = num(v.distinctKeys);
  const hottestPct = num(v.hottestKeyPct), partitions = Math.max(1, Math.round(num(v.shufflePartitions, 200)));
  const cores = Math.max(1, Math.round(num(v.totalCores, 32)));
  const targetMB = Math.max(16, num(v.targetPartitionMB, 128));
  const smallSideGB = num(v.smallSideGB);
  if (totalGB <= 0) errors.push('Shuffle-side size (GB) must be above 0 — use the Spark UI shuffle read/write for the skewed stage, not raw table size.');
  if (hottestPct < 0 || hottestPct > 100) errors.push('Hottest-key share must be between 0 and 100%.');
  if (errors.length) return { errors };
  const totalMB = totalGB * 1024;
  const avgPartitionMB = totalMB / partitions;
  const hottestMB = totalMB * hottestPct / 100;
  const uniformKeyMB = distinctKeys > 0 ? totalMB / distinctKeys : null;
  const skewRatio = avgPartitionMB > 0 ? hottestMB / avgPartitionMB : 0;
  const fairSharePct = distinctKeys > 0 ? 100 / distinctKeys : null;
  const bySize = Math.ceil(totalMB / targetMB);
  const byParallelism = cores * 3; // ~2-4 tasks/core rule of thumb
  const recommended = Math.max(8, Math.min(Math.max(bySize, byParallelism), 100000));
  const saltFactor = hottestMB > targetMB ? Math.ceil(hottestMB / targetMB) : 1;
  const verdict = hottestPct >= 20 || skewRatio >= 10 ? 'severe'
    : hottestPct >= 5 || skewRatio >= 4 ? 'material'
    : hottestPct >= 1 || skewRatio >= 2 ? 'mild' : 'low';
  const advice = [];
  advice.push('AQE first: spark.sql.adaptive.enabled=true with skewJoin handling splits skewed partitions at runtime (Spark 3+) — try it before salting, it needs no code change.');
  if (verdict === 'severe' || verdict === 'material')
    advice.push(`Salting: split the hot key ${saltFactor} ways (salt = rand()*${saltFactor} on the big side, explode the small side ${saltFactor}×) so no task holds the whole ${hottestMB.toFixed(0)} MB hot key.`);
  if (smallSideGB > 0 && smallSideGB * 1024 <= 512)
    advice.push(`Small side is ${smallSideGB} GB — a broadcast join may remove the shuffle entirely; raise spark.sql.autoBroadcastJoinThreshold deliberately and watch executor memory.`);
  else if (smallSideGB > 0)
    advice.push(`Small side ${smallSideGB} GB is too large to broadcast safely; keep the shuffle join and fix skew/partitioning.`);
  if (avgPartitionMB > targetMB * 2)
    advice.push(`Average partition ${avgPartitionMB.toFixed(0)} MB is well above the ${targetMB} MB target — raise shuffle partitions toward ${recommended} even without skew.`);
  if (avgPartitionMB < 16 && partitions > cores * 4)
    advice.push(`Average partition only ${avgPartitionMB.toFixed(1)} MB across ${partitions} partitions — over-partitioned; scheduler overhead dominates. AQE coalesce or fewer partitions.`);
  if (distinctKeys > 0 && distinctKeys < partitions)
    advice.push(`Only ${distinctKeys.toLocaleString()} distinct keys for ${partitions} partitions — most partitions are empty by construction; parallelism is capped by key count, not config.`);
  const code = [
    '# 1) AQE + skew handling (try first, no code change)',
    'spark.conf.set("spark.sql.adaptive.enabled", "true")',
    'spark.conf.set("spark.sql.adaptive.skewJoin.enabled", "true")',
    `spark.conf.set("spark.sql.shuffle.partitions", "${recommended}")  # from ${totalGB} GB / ${targetMB} MB target`,
    '',
    saltFactor > 1 ? [
      `# 2) Salting the hot key ${saltFactor} ways (if AQE is not enough)`,
      'from pyspark.sql import functions as F',
      `SALT = ${saltFactor}`,
      'big_salted = big.withColumn("salt", (F.rand() * SALT).cast("int"))',
      'small_exploded = (small.withColumn("salt", F.explode(F.array([F.lit(i) for i in range(SALT)]))))',
      'joined = big_salted.join(small_exploded, ["join_key", "salt"]).drop("salt")',
    ].join('\n') : '# 2) No salting needed at these numbers — hot key fits a target partition.',
  ].join('\n');
  return { errors, verdict, totalMB, avgPartitionMB, hottestMB, uniformKeyMB, skewRatio,
    fairSharePct, recommended, bySize, byParallelism, saltFactor, advice, code,
    rowsPerPartition: rowsM > 0 ? rowsM * 1e6 / partitions : null,
    hottestRows: rowsM > 0 ? rowsM * 1e6 * hottestPct / 100 : null,
    stragglerNote: skewRatio >= 2
      ? `The hottest task holds ~${skewRatio.toFixed(1)}× the average partition — stage time is set by that one task while other executors idle.`
      : 'Hot key is within ~2× of an average partition — look elsewhere (spill, GC, UDFs) before blaming skew.' };
}
