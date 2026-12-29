'use strict'

const parseURI = require('parse-uri')

const ILLEGALS = /[^a-z0-9:/?#[\]@!$&'()*+,;=.\-_~%\u0080-\uffff]/i
const HEX1 = /%[^0-9a-f]/i
const HEX2 = /%[0-9a-f](:?[^0-9a-f]|$)/i
const PROTOCOL = /^[a-z][a-z0-9+\-.]*:$/
const PATH = /^\/\//
const DEC_OCTET = /^(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]\d|\d)$/
const H16 = /^[0-9a-f]{1,4}$/i
const IPV_FUTURE = /^v[0-9a-f]+\.[a-z0-9\-._~!$&'()*+,;=:]+$/i
const INVALID_HOST_CHARS = /[:[\]]/
const INVALID_USERINFO_CHARS = /[[\]@]/
const MAX_IPV6_LENGTH = 45
const IPV6_GROUPS = 8
const IPV4_GROUPS = 2

const isIPv4 = value => {
  const octets = value.split('.')
  return octets.length === 4 && octets.every(octet => DEC_OCTET.test(octet))
}

const countIPv6Groups = (segments, allowIPv4Tail) => {
  const lastIndex = segments.length - 1
  const hasIPv4Tail = allowIPv4Tail && segments[lastIndex].includes('.')
  const hexEnd = hasIPv4Tail ? lastIndex : segments.length

  for (let i = 0; i < hexEnd; i++) {
    if (!H16.test(segments[i])) return -1
  }

  if (hasIPv4Tail) {
    return isIPv4(segments[lastIndex]) ? hexEnd + IPV4_GROUPS : -1
  }

  return hexEnd
}

const isIPv6 = value => {
  if (value.length > MAX_IPV6_LENGTH) return false

  const halves = value.split('::')
  if (halves.length > 2) return false

  if (halves.length === 1) {
    return countIPv6Groups(value.split(':'), true) === IPV6_GROUPS
  }

  const left = halves[0] ? countIPv6Groups(halves[0].split(':'), false) : 0
  if (left === -1) return false

  const right = halves[1] ? countIPv6Groups(halves[1].split(':'), true) : 0
  if (right === -1) return false

  return left + right < IPV6_GROUPS
}

const isValidHost = hostname => {
  if (!hostname) return true
  if (hostname.startsWith('[') && hostname.endsWith(']')) {
    const literal = hostname.slice(1, -1)
    return isIPv6(literal) || IPV_FUTURE.test(literal)
  }
  return !INVALID_HOST_CHARS.test(hostname)
}

const isValidAuthority = uri =>
  !INVALID_USERINFO_CHARS.test(uri.userInfo) && isValidHost(uri.hostname)

module.exports = (input, opts) => {
  if (!input) return false
  const raw = String(input)

  if (!raw) return false
  if (ILLEGALS.test(raw)) return false
  if (HEX1.test(raw) || HEX2.test(raw)) return false

  const uri = parseURI(raw, opts)
  if (!uri.protocol || !PROTOCOL.test(uri.protocol.toLowerCase())) return false
  if (!uri.authority && PATH.test(uri.pathname)) return false
  if (uri.authority && !isValidAuthority(uri)) return false

  return true
}
