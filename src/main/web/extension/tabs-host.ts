// sesh's native messaging host outside Windows, run by sesh's own executable in Node mode from the script sesh
// registers with the browsers: carries the extension's messages to sesh's socket, named by the first argument.
import { connect } from 'node:net'
import { relay } from './tabs-relay'

const socket = process.argv[2]
if (!socket) process.exit(1)
relay({ input: process.stdin, output: process.stdout, connect: () => connect(socket), onEnd: () => process.exit(0) })
