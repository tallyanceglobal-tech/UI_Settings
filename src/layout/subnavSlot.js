import { createContext, useContext } from 'react'

/** The element beside the main sidebar where a record's sub menu (the sub sidebar) is shown. */
export const SubnavSlotContext = createContext(null)

export function useSubnavSlot() {
  return useContext(SubnavSlotContext)
}
