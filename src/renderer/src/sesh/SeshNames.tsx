import type { Sesh } from '../../../shared/sesh'
import { seshNames } from '../../../shared/sesh-names'

interface SeshNamesProps {
  sesh: Pick<Sesh, 'title' | 'folder'>
  /** A CSS module with `names`, `name` and `folder` classes, so each place lays them out its own way. */
  classes: CSSModuleClasses
  title?: string
}

/** A sesh's name, and its folder's name once the name is the conversation's title. */
export function SeshNames({ sesh, classes, title }: SeshNamesProps) {
  const { name, folder } = seshNames(sesh)
  return (
    <span className={classes.names} title={title}>
      <span className={classes.name}>{name}</span>
      {folder && <span className={classes.folder}>{folder}</span>}
    </span>
  )
}
