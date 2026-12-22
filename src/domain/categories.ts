import type { AppData, Category, CategoryColor, CategoryIcon, Item } from './types';

export const CATEGORY_COLORS: CategoryColor[] = [
  'blue', 'purple', 'green', 'red', 'amber', 'teal', 'pink', 'gray',
];
export const CATEGORY_ICONS: CategoryIcon[] = [
  'card', 'tv', 'tag', 'home', 'bolt', 'water', 'wifi', 'phone',
  'car', 'health', 'education', 'shield', 'gym', 'gift', 'bank', 'cart',
];
export const FALLBACK_CATEGORY = 'Otro';

export function defaultCategories(): Category[] {
  return [
    { name: 'Pago', color: 'blue', icon: 'card' },
    { name: 'Suscripción', color: 'purple', icon: 'tv' },
    { name: FALLBACK_CATEGORY, color: 'green', icon: 'tag' },
  ];
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export function findCategory(categories: Category[], name: string): Category | undefined {
  return categories.find((entry) => same(entry.name, name));
}

export function ensureCategory(
  categories: Category[],
  name: string,
): { name: string; categories: Category[] } {
  const existing = findCategory(categories, name);
  if (existing) return { name: existing.name, categories };
  const color =
    CATEGORY_COLORS.find((c) => !categories.some((entry) => entry.color === c)) ??
    CATEGORY_COLORS[categories.length % CATEGORY_COLORS.length];
  return { name, categories: [...categories, { name, color, icon: 'tag' }] };
}

type Result = { data: AppData } | { error: string };

function validateName(categories: Category[], name: string, current?: string): string | null {
  if (name === '') return 'Ingresa un nombre.';
  const clash = findCategory(categories, name);
  if (clash && (current === undefined || !same(clash.name, current))) {
    return `Ya existe la categoría "${clash.name}".`;
  }
  return null;
}

export function addCategory(data: AppData, category: Category): Result {
  const name = category.name.trim();
  const error = validateName(data.categories, name);
  if (error) return { error };
  return { data: { ...data, categories: [...data.categories, { ...category, name }] } };
}

function retag(data: AppData, from: string, to: string): Pick<AppData, 'items' | 'lastPaid'> {
  const move = (item: Item) => (same(item.category, from) ? { ...item, category: to } : item);
  return { items: data.items.map(move), lastPaid: data.lastPaid ? move(data.lastPaid) : null };
}

export function updateCategory(data: AppData, current: string, category: Category): Result {
  const existing = findCategory(data.categories, current);
  if (!existing) return { error: 'La categoría ya no existe.' };
  const name = category.name.trim();
  if (same(existing.name, FALLBACK_CATEGORY) && name !== existing.name) {
    return { error: `"${FALLBACK_CATEGORY}" no se puede renombrar.` };
  }
  const error = validateName(data.categories, name, existing.name);
  if (error) return { error };
  return {
    data: {
      ...data,
      ...retag(data, existing.name, name),
      categories: data.categories.map((c) => (c === existing ? { ...category, name } : c)),
    },
  };
}

export function deleteCategory(data: AppData, name: string): AppData {
  const existing = findCategory(data.categories, name);
  if (!existing || same(existing.name, FALLBACK_CATEGORY)) return data;
  return {
    ...data,
    ...retag(data, existing.name, FALLBACK_CATEGORY),
    categories: data.categories.filter((c) => c !== existing),
  };
}

export function countByCategory(data: AppData, name: string): number {
  return data.items.filter((item) => same(item.category, name)).length;
}
