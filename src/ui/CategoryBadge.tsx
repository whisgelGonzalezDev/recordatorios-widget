import {
  Banknote, Car, CreditCard, Dumbbell, Droplet, Gift, GraduationCap, HeartPulse, House,
  Phone, Shield, ShoppingCart, Tag, Tv, Wifi, Zap, type LucideIcon,
} from 'lucide-react';
import type { Category, CategoryIcon } from '../domain/types';

export const ICONS: Record<CategoryIcon, LucideIcon> = {
  card: CreditCard, tv: Tv, tag: Tag, home: House, bolt: Zap, water: Droplet, wifi: Wifi,
  phone: Phone, car: Car, health: HeartPulse, education: GraduationCap, shield: Shield,
  gym: Dumbbell, gift: Gift, bank: Banknote, cart: ShoppingCart,
};

export function CategoryBadge({ category, size = 34 }: { category?: Category; size?: number }) {
  const Icon = ICONS[category?.icon ?? 'tag'] ?? Tag;
  return (
    <span
      className={`badge cat--${category?.color ?? 'gray'}`}
      style={{ width: size, height: size }}
      title={category?.name}
    >
      <Icon size={Math.round(size * 0.52)} aria-hidden />
    </span>
  );
}
