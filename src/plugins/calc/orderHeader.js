import { isBlank, toFlag } from './numbers.js'

export const orderHeader = {
  computed: [],
  compute(values, { changed }) {
    if (changed === 'rcmApplicable' && toFlag(values.rcmApplicable) && !isBlank(values.gstSelection)) {
      return { gstSelection: '' }
    }
    if (changed === 'gstSelection' && !isBlank(values.gstSelection) && toFlag(values.rcmApplicable)) {
      return { rcmApplicable: false }
    }
    return {}
  },
}
