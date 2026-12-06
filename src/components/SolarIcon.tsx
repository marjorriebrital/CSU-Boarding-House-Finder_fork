import { Icon, addCollection } from '@iconify/react';
import solarBoldIcons from '../utils/solarBoldIcons.json';

// Register only the Solar Bold icons used in the app for fast mobile loading
addCollection(solarBoldIcons as never);

interface SolarIconProps {
  name: string;
  size?: number;
  className?: string;
}

export function SolarIcon({ name, size = 20, className = '' }: SolarIconProps) {
  const iconName = name.startsWith('solar:') ? name : `solar:${name}`;
  return (
    <Icon
      icon={iconName}
      width={size}
      height={size}
      className={`inline-block shrink-0 ${className}`}
    />
  );
}
