// The team email is never written as plain text. It is stored scrambled (split + reversed + base64)
// and only decoded after the in-app human check. This stops simple scrapers; it is not strong secrecy.
const P = ['t92YuwWah1', '2ZAl2az52b', 'i9GbsVGa'];
export function revealEmail(): string {
  const b64 = P.join('').split('').reverse().join('');
  return atob(b64);
}
