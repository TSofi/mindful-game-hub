# Roadmap

Ideas for later.

## Send the recovery code by email

Today the recovery code can be copied or saved to a file. Later it could also be sent by email, right after it is created.

- The page and the server are ready. The email field appears by itself when an email service is connected.
- Without an own domain: Brevo (free plan). It needs a sender address, and players see the beginning of that address.
- With an own domain: Resend, or Brevo with the domain confirmed. Letters land in spam less often.
- To do: choose the sender address, make the account and the key, turn off stored letter texts, set the shortest log retention, add `MAIL_FROM` and the key in Vercel, send a real test letter.
- The address is used once and is never saved in the game's database or logs.
