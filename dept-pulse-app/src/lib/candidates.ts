/**
 * Candidate types & loader
 */

export interface Candidate {
  id: string;
  name: string;
  age: number;
  role: string;
  highlight: string;
  drawback: string;
  slots_taken: number;
  rationality: number;
  humanity: number;
  future: number;
  reality: number;
  meaning: number;
  display_order: number;
}

export const TOTAL_SLOTS = 6;

/** 验证选择是否合法（占用名额必须正好 = 6） */
export function validateSelection(
  selectedIds: string[],
  candidates: Candidate[]
): { valid: boolean; slotsUsed: number; message?: string } {
  let slots = 0;
  for (const id of selectedIds) {
    const c = candidates.find(x => x.id === id);
    if (!c) {
      return { valid: false, slotsUsed: slots, message: `未知候选人 ${id}` };
    }
    slots += c.slots_taken;
  }
  if (slots > TOTAL_SLOTS) {
    return { valid: false, slotsUsed: slots, message: `超出名额（${slots}/${TOTAL_SLOTS}）` };
  }
  if (slots < TOTAL_SLOTS) {
    return { valid: false, slotsUsed: slots, message: `还差 ${TOTAL_SLOTS - slots} 个名额` };
  }
  return { valid: true, slotsUsed: slots };
}
