export interface BulkSelectionContext {
  isSelected: (index: number) => boolean;
  toggle: (index: number) => void;
}
