export interface NavigateAddressInput {
  address: string;
  protocol?: 'http://' | 'https://';
}

/*
Separates a pasted or typed HTTP protocol from a Navigate address.
---
Inputs: The author's address text.
---
Output: The address and, when present, its normalized HTTP protocol.
*/
export function splitNavigateAddress(value: string): NavigateAddressInput {
  const match = /^(https?:\/\/)/i.exec(value);
  if (match === null) return { address: value };
  return { address: value.slice(match[0].length), protocol: match[0].toLowerCase() as 'http://' | 'https://' };
}
