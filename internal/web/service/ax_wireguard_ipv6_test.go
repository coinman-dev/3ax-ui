package service

import (
	"slices"
	"strings"
	"testing"

	"github.com/mhsanaei/3x-ui/v3/internal/database/model"
)

func TestDefaultWireguardClientsAllocatesIPv6(t *testing.T) {
	const on = `{"subnetIp":"10.0.0.0","subnetCidr":24,"ipv6Enabled":true,"ipv6Subnet":"fd00:1::/64"}`
	existing := []model.Client{{Email: "old@wg", AllowedIPs: []string{"10.0.0.2/32", "fd00:1::2/128"}}}
	for _, tt := range []struct {
		name     string
		settings string
		want     [][]string
	}{
		{"enabled", on, [][]string{{"10.0.0.3/32", "fd00:1::4/128"}, {"10.0.0.4/32", "fd00:1::5/128"}}},
		{"switched off keeps the subnet unused", strings.Replace(on, "true", "false", 1), [][]string{{"10.0.0.3/32"}, {"10.0.0.4/32"}}},
	} {
		t.Run(tt.name, func(t *testing.T) {
			clients := []model.Client{{Email: "a@wg"}, {Email: "b@wg"}}
			wire := []any{map[string]any{"email": "a@wg"}, map[string]any{"email": "b@wg"}}
			crossUsed := map[string]string{"fd00:1::3/128": "inbound 'awg' (#10)"}
			if err := defaultWireguardClients(tt.settings, existing, clients, wire, crossUsed); err != nil {
				t.Fatalf("defaultWireguardClients: %v", err)
			}
			for i, want := range tt.want {
				if got := wire[i].(map[string]any)["allowedIPs"].([]string); !slices.Equal(got, want) {
					t.Errorf("client %d allowedIPs = %v, want %v", i, got, want)
				}
			}
		})
	}
}

// A subnet no address can come from would fail every later client add instead.
func TestWireguardInboundSaveRejectsBadIPv6Subnet(t *testing.T) {
	setupConflictDB(t)
	svc := &InboundService{}
	settings := func(subnet string) string {
		return `{"secretKey":"QGVlb2dXc1ZTWGw0ZXBzZndsWmtMaUM5MUlNYjBHWFdYbz0=","peers":[],"clients":[],"ipv6Enabled":true,"ipv6Subnet":"` + subnet + `"}`
	}
	for _, tt := range []struct{ subnet, wantErr string }{
		{"", "ipv6Subnet is required"},
		{"fd00::", "invalid ipv6Subnet"},
		{"10.0.0.0/24", "not an IPv6 prefix"},
	} {
		_, _, err := svc.AddInbound(&model.Inbound{
			Tag: "wg-bad", Listen: "0.0.0.0", Port: 51820, Protocol: model.WireGuard, Settings: settings(tt.subnet),
		})
		if err == nil || !strings.Contains(err.Error(), tt.wantErr) {
			t.Errorf("add with subnet %q: err = %v, want %q", tt.subnet, err, tt.wantErr)
		}
	}

	created, _, err := svc.AddInbound(&model.Inbound{
		Tag: "wg-ok", Listen: "0.0.0.0", Port: 51821, Protocol: model.WireGuard, Settings: settings("fd00:1::/64"),
	})
	if err != nil {
		t.Fatalf("a valid subnet was refused: %v", err)
	}
	update := *created
	update.Settings = settings("10.0.0.0/24")
	if _, _, err := svc.UpdateInbound(&update); err == nil || !strings.Contains(err.Error(), "not an IPv6 prefix") {
		t.Errorf("update: err = %v, want the bad subnet refused", err)
	}
}
