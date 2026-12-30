import { Icon } from './Icon';

export function PageHeader({ section, title, children }) {
  return (
    <div className="wrap page-top">
      <div className="crumb">
        <Icon name="house" />
        Home / {section}
      </div>
      <h1>{title}</h1>
      <p>{children}</p>
    </div>
  );
}
