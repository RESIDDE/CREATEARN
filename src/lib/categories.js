/** Business categories. A business picks one; each campaign takes it unless the business changes it. */
export const CATEGORIES = [
  { key: "food", label: "Food & drinks" },
  { key: "fashion", label: "Fashion" },
  { key: "beauty", label: "Beauty & hair" },
  { key: "cars", label: "Cars & auto" },
  { key: "tech", label: "Phones & gadgets" },
  { key: "home", label: "Home & furniture" },
  { key: "health", label: "Health & fitness" },
  { key: "events", label: "Events & nightlife" },
  { key: "services", label: "Services" },
  { key: "other", label: "Other" },
];
export const categoryLabel = (k) => CATEGORIES.find((c) => c.key === k)?.label || "Other";

/** A campaign's category: its own, else its business's, else "other". */
export function categoryOf(c, db) {
  return c.category || db.businesses.find((b) => b.id === c.businessId)?.category || "other";
}
