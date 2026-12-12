/** Small dependency-free id generator (avoids extra packages). */
export function nanoid(size = 12): string {
  const alphabet = 'useandom26T198340PX75pxJACKVERYMINDBUSHWOLFGQZbfghjklqvwyzrict'
  let id = ''
  for (let i = 0; i < size; i++) {
    id += alphabet[(Math.random() * alphabet.length) | 0]
  }
  return id
}
