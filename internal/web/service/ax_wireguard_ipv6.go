package service

import (
	"encoding/json"
	"fmt"
	"net/netip"
	"slices"

	"github.com/mhsanaei/3x-ui/v3/internal/amneziawg"
	"github.com/mhsanaei/3x-ui/v3/internal/database/model"
)

// wireguardIPv6Settings is the IPv6 part of a WireGuard inbound's settings: Xray ignores
// both keys, they only drive which tunnel addresses the panel hands out.
type wireguardIPv6Settings struct {
	IPv6Enabled bool   `json:"ipv6Enabled"`
	IPv6Subnet  string `json:"ipv6Subnet"`
}

// wireguardIPv6Base is the subnet new clients get their IPv6 address from, "" when IPv6 is off.
func wireguardIPv6Base(settingsJSON string) string {
	var parsed wireguardIPv6Settings
	if err := json.Unmarshal([]byte(settingsJSON), &parsed); err != nil || !parsed.IPv6Enabled {
		return ""
	}
	return parsed.IPv6Subnet
}

// withWireguardIPv6 pairs a freshly allocated IPv4 address with an IPv6 one from the
// inbound's subnet when IPv6 is on; used must not yet hold the IPv4 address.
func withWireguardIPv6(settingsJSON string, used []string, address string) ([]string, error) {
	base := wireguardIPv6Base(settingsJSON)
	if base == "" {
		return []string{address}, nil
	}
	address6, err := allocateWireguardAddress(append(slices.Clip(used), address), base, false)
	if err != nil {
		return nil, err
	}
	return []string{address, address6}, nil
}

// wireguardDeviceAddressFits reports whether the inbound serves address: IPv4 from prefix4,
// IPv6 only from its IPv6 subnet while IPv6 is on.
func wireguardDeviceAddressFits(settingsJSON string, prefix4 netip.Prefix, address string) bool {
	host := wireguardHostAddr(address)
	if host.Is4() {
		return prefix4.Contains(host)
	}
	prefix6, err := netip.ParsePrefix(wireguardIPv6Base(settingsJSON))
	return err == nil && prefix6.Contains(host)
}

// validateWireguardIPv6 refuses a subnet no client address could be allocated from.
func validateWireguardIPv6(inbound *model.Inbound) error {
	if inbound.Protocol != model.WireGuard || inbound.Settings == "" {
		return nil
	}
	var parsed wireguardIPv6Settings
	if err := json.Unmarshal([]byte(inbound.Settings), &parsed); err != nil {
		return fmt.Errorf("wireguard: invalid settings: %w", err)
	}
	if err := amneziawg.ValidateIPv6Subnet(parsed.IPv6Enabled, parsed.IPv6Subnet); err != nil {
		return fmt.Errorf("wireguard: %w", err)
	}
	return nil
}
