package amneziawg

import "fmt"

// generateSignaturePackets builds I2-I5 with the first bytes of a QUIC Initial, a STUN binding
// request, a DTLS handshake and a timestamp; only tags every AmneziaWG engine knows are used.
func generateSignaturePackets() (i2, i3, i4, i5 string) {
	i2 = fmt.Sprintf("<b 0xc30000000108><r %d>", randInt(12, 28))
	i3 = fmt.Sprintf("<b 0x000100002112a442><r %d>", randInt(12, 28))
	i4 = fmt.Sprintf("<b 0x16feff00000000000000><r %d>", randInt(16, 48))
	i5 = fmt.Sprintf("<t><r %d>", randInt(16, 64))
	return i2, i3, i4, i5
}
