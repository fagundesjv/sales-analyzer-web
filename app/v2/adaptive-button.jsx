import {Button, IconButton} from "@content-ventures/design-system/v3";
import s from "./adaptive-button.module.css";

/** A named action that takes a shorter word, or only its icon, where the section is as narrow as a phone. */
export function AdaptiveButton({label, text = label, shortText, icon, shortIcon = icon, shortVariant, ...props}) {
  const short = {...props, variant:shortVariant ?? props.variant, className:s.short};
  return <>
    <Button {...props} icon={icon} aria-label={text === label ? undefined : label} className={s.full}>{text}</Button>
    {shortText ? <Button {...short} icon={shortIcon} aria-label={label} data-word="">{shortText}</Button> :
      <IconButton {...short} icon={shortIcon} label={label} />}
  </>;
}
