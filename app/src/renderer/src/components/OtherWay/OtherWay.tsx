import { navigate } from '../../router/useHashRoute'
import { Icon, type IconName } from '../Icon/Icon'
import './OtherWay.css'

interface Props {
  /** what the other screen would give instead, as a question */
  lead: string
  /** the action, said with the text it will carry over */
  action: string
  icon: IconName
  /** hash path without the "#" */
  to: string
}

/** Search and ask take the same words and give different things: this hands the words to the other one. */
export function OtherWay({ lead, action, icon, to }: Props) {
  return (
    <p className="otherway">
      <span>{lead}</span>
      <a
        href={`#${to}`}
        onClick={(e) => {
          e.preventDefault()
          navigate(to)
        }}
      >
        <Icon name={icon} size={16} />
        {action}
      </a>
    </p>
  )
}
