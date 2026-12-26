import type { ChannelKind } from '../lib/chat';
import { Avatar } from './Avatar';
import { MegaphoneIcon, PeopleIcon } from './Icons';

export function ChannelAvatar({ kind, name, otherEmployeeId }: { kind: ChannelKind; name: string | null; otherEmployeeId: string | null }) {
  if (kind === 'direct') return <Avatar id={otherEmployeeId} name={name ?? '?'} />;
  return (
    <div className={`avatar ${kind === 'announcement' ? 'orange' : 'ink'}`}>
      {kind === 'announcement' ? <MegaphoneIcon /> : <PeopleIcon />}
    </div>
  );
}
