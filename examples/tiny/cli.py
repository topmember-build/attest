"""Command line entry point for Tiny."""
import argparse

from tiny import Server


def main(argv=None):
    parser = argparse.ArgumentParser(prog="tiny")
    sub = parser.add_subparsers(dest="command")
    serve = sub.add_parser("serve")
    serve.add_argument("--port", type=int, default=8000)
    args = parser.parse_args(argv)
    if args.command == "serve":
        print(Server(args.port).start())


if __name__ == "__main__":
    main()
