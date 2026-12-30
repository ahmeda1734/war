# Two PCs that find each other on the home network

Full working code: branch `naql-malafati`, files `naql-malafati/src/Wire.cs` (connection, pairing, finding) and `src/Extras.cs` (class `Firewall`).

```bash
git fetch -q origin naql-malafati && git show origin/naql-malafati:naql-malafati/src/Wire.cs
```

## Own connection instead of Windows sharing

Windows 11 24H2 refuses shares without a password and guest access, and turning that on takes many steps for the owner. An own TCP connection needs: open the program on both PCs, press yes, compare a number.

## Finding

- UDP question to the broadcast address of **every** network card (255.255.255.255 alone goes out of one card only), and to each single address when the network is small (up to 1023). Some Wi-Fi routers drop broadcasts.
- The answer holds an id made once per PC, the PC name and the port. Remember the id. The IP changes: search again after every break.
- Both directions: the old PC waits for a call, and also calls the new one back. One firewall that refuses is then not enough to stop it.
- Last resort after about 20 seconds: a field to type the address, plus three things to check (program open on both, same router, no "guest" Wi-Fi).

## Firewall

Add a rule for the own exe through COM (`HNetCfg.FwPolicy2`, `HNetCfg.FWRule`) **before** listening, else Windows asks the owner. Inbound, all profiles (home networks are often marked "public"), `RemoteAddresses = "LocalSubnet"`. Remove it on exit, and remove an old one by name at start. Needs administrator.

## Who may connect

First time: both screens show the same six digits, the owner presses yes on the PC whose files are read. The number comes from both random values and the public key, so someone in between would show a different one. The agreed key is kept with `ProtectedData` for this user, and later starts prove it with HMAC without asking. No password exists, so none can be stored.

The side with the files only answers "list" and "read". It has no code to write, rename or delete.

## Keeping the line alive

- Messages: length, kind, content; refuse lengths above a limit. Each block carries its own hash.
- A sign of life every 4 seconds when quiet. Silence of 45 to 60 seconds counts as cut. TCP alone can wait for hours after a cable is pulled.
- Ask for up to 24 MB ahead instead of file by file: thousands of small files become many times faster.
- After any break: search, connect, prove the key, go on. The owner does nothing.
- Hold both PCs awake (`SetThreadExecutionState`). For information, read the sleep setting with `powrprof.dll` (`PowerGetActiveScheme`, `PowerReadACValueIndex`).

## Cables

| Cable | Works between two PCs? |
|---|---|
| LAN cable between the two network sockets | Yes. Windows gives itself 169.254.x.x after about a minute; finding must cover those addresses too |
| Ordinary USB cable (A to A, A to C) | No, and A to A can do damage |
| Special "USB transfer" cable | Only with its own chip and driver |

Never tried so far: two physical PCs, real Wi-Fi, a direct LAN cable. The tests ran both roles on one machine through a relay program that cuts and stalls the connection. Say so when delivering.
