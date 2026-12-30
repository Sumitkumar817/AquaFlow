import { Icon as IconifyIcon, addCollection } from '@iconify/react';
import { fa6SolidSubset } from './iconData';

addCollection(fa6SolidSubset);

export function Icon({ name, className = '', style }) {
  return (
    <IconifyIcon
      // icon={`fa6-solid:${name}`}
      className={`ico ${className}`.trim()}
      style={style}
      aria-hidden="true"
    />
  );
}
