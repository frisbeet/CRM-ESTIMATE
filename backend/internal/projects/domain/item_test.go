package domain

import (
	"testing"

	"github.com/google/uuid"
	"github.com/stretchr/testify/require"
)

func TestNewItem_NegativeQuantity(t *testing.T) {
	_, err := NewItem(
		uuid.New(),
		"material",
		"бетон",
		-1,
		"м3",
		100,
		0,
		-100,
	)

	require.Error(t, err)
}

func TestNewItem_Valid(t *testing.T) {
	item, err := NewItem(
		uuid.New(),
		"material",
		"бетон",
		10,
		"м3",
		100,
		0,
		1000,
	)

	require.NoError(t, err)
	require.NotNil(t, item)
}
