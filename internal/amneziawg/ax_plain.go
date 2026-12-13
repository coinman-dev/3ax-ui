package amneziawg

import "strings"

// IsPlainWireGuard reports that no AmneziaWG knob is set, so the server speaks plain
// WireGuard and a client config must carry no key official WireGuard apps refuse.
func (o Obfuscation31) IsPlainWireGuard() bool {
	if o.Jc != 0 || o.S1 != 0 || o.S2 != 0 || o.S3 != 0 || o.S4 != 0 || o.RandomTrailers || o.DisableCookies {
		return false
	}
	for i, h := range []string{o.H1, o.H2, o.H3, o.H4} {
		messageType := int64(i + 1)
		if lo, hi, ok := parseUintRange(h); strings.TrimSpace(h) != "" && (!ok || lo != messageType || hi != messageType) {
			return false
		}
	}
	for _, v := range []string{
		o.I1, o.I2, o.I3, o.I4, o.I5,
		o.HeaderProtectionKey, o.ContentPaddingAddition,
		o.RekeyAfterTime, o.RekeyTimeout, o.RejectAfterTime, o.KeepaliveTimeout, o.MaxHandshakeAttempts,
	} {
		if strings.TrimSpace(v) != "" {
			return false
		}
	}
	return true
}
