package service

import (
	"encoding/json"
	"fmt"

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
