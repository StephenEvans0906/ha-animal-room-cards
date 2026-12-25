# GitHub's Macs and the iPhone builds (researched 2026-12-25)

## What happens
Every iPhone run on GitHub's hosted Macs since 2026-12-24 (57 runs of ios.yml and isopod-ios.yml, on macos-15, macos-26
and macos-15-intel) waited 15 minutes and was cancelled by GitHub before a single step ran. Each run's annotations say:
"The job was not acquired by Runner of type hosted even after multiple attempts" and "Due to capacity constraints, jobs
targeting macOS arm64 runners may experience longer queue times." The repository is public (free Macs), Linux jobs run normally,
so it is not our setup.

## What others see
- The shortage has been reported since early November 2026 and got worse in December (examples: 37 of 37 macos-26 jobs
  unacquired on Dec 9 in one project; 156 of 291 macOS jobs on Dec 23 in another). GitHub added a docs note on 2026-11-12 that
  macOS jobs may take longer to start under high demand; there is no announced fix.
- Workarounds others report: re-running, pinning macos-15 instead of macos-latest (we already use macos-15, and Intel failed too),
  automatic re-runs of unacquired jobs, or moving the Mac work elsewhere.
- Sources: github.com/orgs/community/discussions/211885, 212069, 212075, 214701; actions/runner-images#15291.

## What we do
1. ios.yml no longer runs on every push to main. It runs by hand (Actions → ios → Run workflow) and twice a night at 2 and 4 AM
   Arizona as a check build only (TestFlight only from a by-hand run with "Send it to TestFlight" ticked).
   isopod-ios.yml was already by hand only.
2. The reliable Mac is Codemagic (codemagic.yaml, already set up; it built and uploaded Siphon 1.0). Free: 500 macOS M2 minutes
   a month; past that $0.095 per minute (codemagic.io/pricing): about $1-1.50 per iPhone build, likely $0-15 a month for three
   apps. Turning on billing (with a monthly cap) means a build never waits for the 1st of the month.
3. Other options, if ever needed: Bitrise (about 500 free macOS minutes a month; needs its own account and the Apple key in its
   secrets); a used M1/M2 Mac mini at home as a self-hosted runner (one-time cost; also unlocks Xcode Cloud's 25 free hours a
   month, which needs Xcode on a Mac for its first setup, and the iPhone simulator); cloud Mac rentals (24-hour minimums, not
   worth it at this size). GitHub's paid larger Macs draw on the same short supply.
