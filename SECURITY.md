# Security policy

## Supported versions

Security fixes are released for the newest version of each release line:

| Release line | For | Supported |
| --- | --- | --- |
| 3.x | Meteor 3 | yes |
| 2.1.x | Meteor 2 | yes |
| 2.2.2 release candidates | Meteor 2 | no: retired, 2.2.2-rc.4 is the last one |
| older versions | | no |

The [changelog](CHANGELOG.md) lists the versions of each line.

## Reporting a vulnerability

Please do not report a vulnerability in a public issue, pull request or forum post.

Report it privately with [Report a vulnerability](https://github.com/Meteor-Community-Packages/meteor-tabular/security/advisories/new), on the Security tab of this repository. Say which versions you tested, what an attacker can do, and how to reproduce it.

What happens next:

- We aim to answer within 7 days.
- If you have no answer after 14 days, open a public issue that only says that a security report is waiting for an answer, without any detail about it. The maintainers of this package are volunteers, and a notification can be missed.
- A fix is released on every supported release line before the vulnerability is made public.
- It is then announced in a GitHub security advisory, in the changelog and on the [Meteor forums](https://forums.meteor.com/). The announcement says what is affected and how to upgrade; it does not include a way to exploit the vulnerability.
- You are credited in the advisory and the changelog, unless you prefer not to be.

## For applications that use this package

The [Security](README.md#security) section of the README describes the checks the package makes and those that are left to the application.
