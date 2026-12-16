/** Staff may type a short login ID: "admin" means "admin@speedmobiles.local". Full emails pass through. */
export function loginEmail(input: string) {
  const id = input.trim().toLowerCase();
  return id && !id.includes("@") ? `${id}@speedmobiles.local` : id;
}
