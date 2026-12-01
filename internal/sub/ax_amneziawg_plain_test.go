package sub

import (
	"strings"
	"testing"

	"github.com/mhsanaei/3x-ui/v3/internal/amneziawg"
	"github.com/mhsanaei/3x-ui/v3/internal/database/model"
)

// Official WireGuard apps refuse a config with any key they do not know.
func TestAmneziaWGConfigTextWithoutObfuscationIsPlainWireGuard(t *testing.T) {
	keepAlive := model.KeepAliveValue("15-25")
	client := &model.Client{PrivateKey: "clientPriv", AllowedIPs: []string{"10.66.66.2/32", "2001:db8::2/128"}, KeepAlive: &keepAlive}
	server := &amneziawg.ServerSettings{
		PublicKey: "serverPub", PrimaryDNS: "8.8.8.8",
		Jmin: 40, Jmax: 70, H1: "1", H2: " 2 ", H3: "3-3",
	}
	want := strings.Join([]string{
		"[Interface]", "PrivateKey = clientPriv", "Address = 2001:db8::2/128", "Address = 10.66.66.2/32",
		"DNS = 8.8.8.8", "MTU = 1420", "", "# peer", "[Peer]", "PublicKey = serverPub",
		"AllowedIPs = 0.0.0.0/0, ::/0", "Endpoint = 203.0.113.7:51820", "PersistentKeepalive = 15",
	}, "\n")
	if got := amneziaWGConfigText(server, client, "203.0.113.7", 51820, "peer"); got != want {
		t.Fatalf("config:\n%s\nwant:\n%s", got, want)
	}
}

func TestAmneziaWGConfigTextKeepsObfuscationWhenAnyKnobIsSet(t *testing.T) {
	client := &model.Client{PrivateKey: "clientPriv", AllowedIPs: []string{"10.8.1.2/32"}}
	for _, tt := range []struct {
		line string
		set  func(*amneziawg.ServerSettings)
	}{
		{"Jc = 3", func(s *amneziawg.ServerSettings) { s.Jc = 3 }},
		{"S1 = 1", func(s *amneziawg.ServerSettings) { s.S1 = 1 }},
		{"S2 = 1", func(s *amneziawg.ServerSettings) { s.S2 = 1 }},
		{"S3 = 1", func(s *amneziawg.ServerSettings) { s.S3 = 1 }},
		{"S4 = 1", func(s *amneziawg.ServerSettings) { s.S4 = 1 }},
		{"H1 = 5", func(s *amneziawg.ServerSettings) { s.H1 = "5" }},
		{"H2 = 2-9", func(s *amneziawg.ServerSettings) { s.H2 = "2-9" }},
		{"H3 = 5", func(s *amneziawg.ServerSettings) { s.H3 = "5" }},
		{"H4 = 5", func(s *amneziawg.ServerSettings) { s.H4 = "5" }},
		{"I1 = <r 9>", func(s *amneziawg.ServerSettings) { s.I1 = "<r 9>" }},
		{"I5 = <r 9>", func(s *amneziawg.ServerSettings) { s.I5 = "<r 9>" }},
		{"HeaderProtectionKey = k", func(s *amneziawg.ServerSettings) { s.HeaderProtectionKey = "k" }},
		{"ContentPaddingAddition = 8", func(s *amneziawg.ServerSettings) { s.ContentPaddingAddition = "8" }},
		{"RekeyAfterTime = 100", func(s *amneziawg.ServerSettings) { s.RekeyAfterTime = "100" }},
		{"RekeyTimeout = 4", func(s *amneziawg.ServerSettings) { s.RekeyTimeout = "4" }},
		{"RejectAfterTime = 190", func(s *amneziawg.ServerSettings) { s.RejectAfterTime = "190" }},
		{"KeepaliveTimeout = 9", func(s *amneziawg.ServerSettings) { s.KeepaliveTimeout = "9" }},
		{"MaxHandshakeAttempts = 15", func(s *amneziawg.ServerSettings) { s.MaxHandshakeAttempts = "15" }},
		{"RandomTrailers = on", func(s *amneziawg.ServerSettings) { s.RandomTrailers = true }},
		{"DisableCookies = on", func(s *amneziawg.ServerSettings) { s.DisableCookies = true }},
	} {
		t.Run(tt.line, func(t *testing.T) {
			server := &amneziawg.ServerSettings{PublicKey: "serverPub"}
			tt.set(server)
			got := amneziaWGConfigText(server, client, "203.0.113.7", 51820, "peer")
			for _, want := range []string{tt.line, "Jmin = 0"} {
				if !strings.Contains(got, want+"\n") {
					t.Fatalf("missing %q in:\n%s", want, got)
				}
			}
		})
	}
}
