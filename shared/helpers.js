export function docToObj(d) {
  return { uid: d.id, ...d.data() };
}
