type Rule = <T>(free: T[]) => T[]

const anyFree: Rule = free => free
const inOrder: Rule = free => free.slice(0, 1)

const rules: Record<string, Rule> = {
  clinic: inOrder,
  salon: anyFree,
  carwash: anyFree,
}

export function bookableSlots<T>(type: string, slots: T[], isFree: (slot: T) => boolean) {
  return new Set((rules[type] ?? anyFree)(slots.filter(isFree)))
}