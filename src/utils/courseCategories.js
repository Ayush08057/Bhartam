export const starterCategories = ['Mathematics', 'Language', 'Science', 'Philosophy', 'Arts'];

export function courseCategories(records, courses) {
  const names = new Map();
  const inactive = new Set();
  function add(value, active = true) {
    const name = typeof value === 'string' ? value.trim() : '';
    if (!name) return;
    const key = name.toLowerCase();
    if (!active) inactive.add(key);
    else if (!names.has(key)) names.set(key, name);
  }
  for (const row of records) add(row.name, row.isActive !== false);
  if (!records.length) starterCategories.forEach(name => add(name));
  for (const course of courses) add(course.category || course.subject);
  for (const key of inactive) names.delete(key);
  return [...names.values()].sort((a, b) => a.localeCompare(b));
}
