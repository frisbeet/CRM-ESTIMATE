package domain

import "errors"

var (
	ErrEmptyProjectName = errors.New("project name is required")
	ErrEmptySectionName = errors.New("section name is required")
	ErrEmptyItemType    = errors.New("item type is required")
	ErrEmptyDescription = errors.New("item description is required")

	ErrInvalidQuantity = errors.New("quantity cannot be negative")
	ErrInvalidPrice    = errors.New("price cannot be negative")
	ErrInvalidUnit     = errors.New("unit is required")
)
