// One synchronous observer delivery can contain hundreds of changes to the
// same list. Check its ancestry once per run, but inspect every changed node.
export const hasChatMutation = (
  records: readonly MutationRecord[],
  touchesTarget: (target: Node) => boolean,
  touchesChange: (record: MutationRecord) => boolean,
) => {
  let previous: Node | undefined
  for (const record of records) {
    if (record.target !== previous && touchesTarget(record.target)) return true
    previous = record.target
    if (touchesChange(record)) return true
  }
  return false
}
