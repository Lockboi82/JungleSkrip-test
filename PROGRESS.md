# Jungleattraction

Snapshot of JungleSkrip as built in this chat. The running app stays in the workspace root. This folder is a copy of that project without installed packages, git history, or secret files.

## What the app does

- Each person signs in to their own JungleSkrip account. One person's data is not in another person's copy.
- The desk can be installed. Logins are not saved in the installed copy.
- Money shown as history is money already recorded on the desk. A transfer inside JungleSkrip moves only that person's own ledger.
- Coinbase can be connected with Coinbase's own sign-in. After a confirmed amount, JungleSkrip can ask Coinbase to move funds between two portfolios. The money stays at Coinbase.
- PayPal and X Money can be connected from the Money page. Their sign-in stays with those services. JungleSkrip does not save the password. A transfer is not sent unless that service accepts one, and those send calls are not connected.
- The desk can show a Coinbase wallet amount when the person chooses Show Coinbase. The amount is not stored in JungleSkrip.
- An Ethereum wallet already installed in the browser (MetaMask, Rabby, Brave, or the Coinbase Wallet extension) can connect and show the address and the ETH amount. Phantom can connect and show the address. The key stays in the wallet. The connection is not saved.
- JungleSkrip does not take a seed phrase, a private key, a wallet password, or a debit card number.
- There is no Plaid link, no iCloud sign-in, and no Send connector.

## Not included

- Deposits from X Money, PayPal, or Coinbase into an in-app safe.
- Withdrawals to a personal debit card.
- Sign-in to Binance, Kraken, Ledger, or a wallet that is not installed in the browser.
