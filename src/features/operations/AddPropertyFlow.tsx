import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { searchAddressSuggestions, type AddressSuggestion } from '../../lib/mapbox';
import type { PropertyDraft, PropertyUseCaseId } from './types';

type AddPropertyFlowProps = {
  show: boolean;
  addPropertyStep: number;
  setAddPropertyStep: (updater: number | ((prev: number) => number)) => void;
  editingPropertyId: string | null;
  draftUseCases: PropertyUseCaseId[];
  setDraftUseCases: (updater: PropertyUseCaseId[] | ((prev: PropertyUseCaseId[]) => PropertyUseCaseId[])) => void;
  propertyDraft: PropertyDraft;
  setPropertyDraft: (updater: PropertyDraft | ((prev: PropertyDraft) => PropertyDraft)) => void;
  closeAddPropertyFlow: () => void;
  savePropertyDraft: () => void | Promise<void>;
};

const PROPERTY_STATUS_OPTIONS = [
  'Owned',
  'Rented',
  'For Sale',
  'Fix & Flip',
  'Under Contract',
  'Short-Term Rental',
  'Vacant',
] as const;

const PROPERTY_TYPE_OPTIONS = [
  'Single Family',
  'Townhouse',
  'Condo',
  'Multi-Family',
  'Apartment',
  'Commercial',
  'Land',
  'Manufactured',
  'Other',
] as const;

export function AddPropertyFlow({
  show,
  addPropertyStep,
  setAddPropertyStep,
  editingPropertyId,
  draftUseCases,
  setDraftUseCases,
  propertyDraft,
  setPropertyDraft,
  closeAddPropertyFlow,
  savePropertyDraft,
}: AddPropertyFlowProps) {
  const safeTrim = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
  const isEditMode = Boolean(editingPropertyId);
  const totalSteps = 5;
  const isFinalStep = addPropertyStep === totalSteps;
  const topRightLabel = isFinalStep ? (isEditMode ? 'Update' : 'Add') : 'Next';
  const [showPropertyTypeOptions, setShowPropertyTypeOptions] = useState(false);
  const [addressSuggestions, setAddressSuggestions] = useState<AddressSuggestion[]>([]);
  const [searchingAddress, setSearchingAddress] = useState(false);
  const [showAddressSuggestions, setShowAddressSuggestions] = useState(false);

  const composeAddress = (draft: PropertyDraft) => {
    const line1 = safeTrim(draft.streetAddress);
    const line2 = [safeTrim(draft.city), safeTrim(draft.state), safeTrim(draft.zipCode)]
      .filter(Boolean)
      .join(', ');
    const unit = safeTrim(draft.unitApt);
    return [line1, line2, unit ? `Unit/Apt ${unit}` : ''].filter(Boolean).join(', ');
  };

  const canAdvance =
    addPropertyStep === 1
      ? Boolean(
          safeTrim(propertyDraft.streetAddress) &&
            safeTrim(propertyDraft.city) &&
            safeTrim(propertyDraft.state) &&
            safeTrim(propertyDraft.zipCode),
        )
      : addPropertyStep === 2
        ? Boolean(safeTrim(propertyDraft.status))
        : true;

  const handleBack = () => {
    if (addPropertyStep > 1) {
      setAddPropertyStep((s) => s - 1);
      return;
    }
    closeAddPropertyFlow();
  };

  const handleTopRight = () => {
    if (!canAdvance) return;
    if (isFinalStep) {
      savePropertyDraft();
      return;
    }
    setAddPropertyStep((s) => s + 1);
  };

  useEffect(() => {
    if (!show || addPropertyStep !== 1) return;
    if (!showAddressSuggestions) return;
    if (propertyDraft.streetAddress.trim().length < 3) {
      setAddressSuggestions([]);
      setSearchingAddress(false);
      return;
    }
    let cancelled = false;
    const t = setTimeout(async () => {
      setSearchingAddress(true);
      try {
        const rows = await searchAddressSuggestions(propertyDraft.streetAddress);
        if (!cancelled) setAddressSuggestions(rows);
      } catch {
        if (!cancelled) setAddressSuggestions([]);
      } finally {
        if (!cancelled) setSearchingAddress(false);
      }
    }, 220);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [show, addPropertyStep, propertyDraft.streetAddress, showAddressSuggestions]);

  return (
    <Modal visible={show} transparent={false} animationType="slide" onRequestClose={closeAddPropertyFlow}>
      <View style={localStyles.overlay}>
        <KeyboardAvoidingView
          style={localStyles.shell}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
        >
          <View style={localStyles.headerRow}>
            <Pressable
              style={localStyles.backBtn}
              onPress={handleBack}
              accessibilityRole="button"
              accessibilityLabel={addPropertyStep > 1 ? 'Previous step' : 'Close add property flow'}
            >
              <Ionicons name="arrow-back" size={21} color="#0F172A" />
            </Pressable>
            <Pressable
              style={[localStyles.nextBtn, !canAdvance && localStyles.nextBtnDisabled]}
              onPress={handleTopRight}
              disabled={!canAdvance}
              accessibilityRole="button"
              accessibilityLabel={topRightLabel}
            >
              <Text style={localStyles.nextBtnText}>{topRightLabel}</Text>
            </Pressable>
          </View>

          <ScrollView
            style={localStyles.scrollArea}
            contentContainerStyle={localStyles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text style={localStyles.stepText}>Step {addPropertyStep} of {totalSteps}</Text>

            {addPropertyStep === 1 ? (
              <>
                <Text style={localStyles.sectionTitle}>Find Your Property</Text>
                <Text style={localStyles.sectionSubheading}>
                  Add location details. We enrich property info from RentCast when you tap Add.
                </Text>
                <Text style={localStyles.label}>Street Address (Required)</Text>
                <View style={localStyles.addressAutocompleteWrap}>
                  <TextInput
                    value={propertyDraft.streetAddress}
                    onFocus={() => setShowAddressSuggestions(true)}
                    onBlur={() => {
                      setTimeout(() => setShowAddressSuggestions(false), 120);
                    }}
                    onChangeText={(value) =>
                      {
                        if (!showAddressSuggestions) setShowAddressSuggestions(true);
                        setPropertyDraft((prev) => {
                          const next = { ...prev, streetAddress: value };
                          return { ...next, address: composeAddress(next) };
                        });
                      }
                    }
                    placeholder="123 Main St"
                    placeholderTextColor="#94A3B8"
                    style={localStyles.input}
                  />
                  {showAddressSuggestions && propertyDraft.streetAddress.trim().length >= 3 ? (
                    <View style={localStyles.addressSuggestMenu}>
                      {searchingAddress ? (
                        <Text style={localStyles.addressSuggestHint}>Searching...</Text>
                      ) : addressSuggestions.length ? (
                        addressSuggestions.map((item) => (
                          <Pressable
                            key={item.id}
                            style={({ pressed }) => [
                              localStyles.addressSuggestRow,
                              pressed && { backgroundColor: '#F8FAFC' },
                            ]}
                            onPress={() => {
                              setShowAddressSuggestions(false);
                              setAddressSuggestions([]);
                              setPropertyDraft((prev) => {
                                const next = {
                                  ...prev,
                                  streetAddress: item.streetAddress || prev.streetAddress,
                                  city: item.city || prev.city,
                                  state: item.state || prev.state,
                                  zipCode: item.zipCode || prev.zipCode,
                                };
                                return { ...next, address: composeAddress(next) };
                              });
                            }}
                          >
                            <Text style={localStyles.addressSuggestLabel} numberOfLines={1}>
                              {item.label}
                            </Text>
                          </Pressable>
                        ))
                      ) : (
                        <Text style={localStyles.addressSuggestHint}>No suggestions found.</Text>
                      )}
                    </View>
                  ) : null}
                </View>
                <Text style={localStyles.label}>City (Required)</Text>
                <TextInput
                  value={propertyDraft.city}
                  onChangeText={(value) =>
                    setPropertyDraft((prev) => {
                      const next = { ...prev, city: value };
                      return { ...next, address: composeAddress(next) };
                    })
                  }
                  placeholder="Miami"
                  placeholderTextColor="#94A3B8"
                  style={localStyles.input}
                />
                <View style={localStyles.split}>
                  <View style={localStyles.splitInput}>
                    <Text style={localStyles.label}>State (Required)</Text>
                    <TextInput
                      value={propertyDraft.state}
                      onChangeText={(value) =>
                        setPropertyDraft((prev) => {
                          const next = { ...prev, state: value };
                          return { ...next, address: composeAddress(next) };
                        })
                      }
                      placeholder="FL"
                      placeholderTextColor="#94A3B8"
                      autoCapitalize="characters"
                      style={localStyles.input}
                    />
                  </View>
                  <View style={localStyles.splitInput}>
                    <Text style={localStyles.label}>ZIP Code (Required)</Text>
                    <TextInput
                      value={propertyDraft.zipCode}
                      onChangeText={(value) =>
                        setPropertyDraft((prev) => {
                          const next = { ...prev, zipCode: value };
                          return { ...next, address: composeAddress(next) };
                        })
                      }
                      placeholder="33101"
                      placeholderTextColor="#94A3B8"
                      keyboardType="numeric"
                      style={localStyles.input}
                    />
                  </View>
                </View>
                <Text style={localStyles.label}>Unit / Apt # (Optional)</Text>
                <TextInput
                  value={propertyDraft.unitApt}
                  onChangeText={(value) =>
                    setPropertyDraft((prev) => {
                      const next = { ...prev, unitApt: value };
                      return { ...next, address: composeAddress(next) };
                    })
                  }
                  placeholder="Apt 4B"
                  placeholderTextColor="#94A3B8"
                  style={localStyles.input}
                />
                <Text style={localStyles.extractedHint}>
                  Property details are auto-enriched from RentCast when you tap Add on Step 5.
                </Text>
              </>
            ) : null}

            {addPropertyStep === 2 ? (
              <>
                <Text style={localStyles.sectionTitle}>Property Status</Text>
                <Text style={localStyles.sectionSubheading}>What is the current status?</Text>
                <View style={localStyles.chipWrap}>
                  {PROPERTY_STATUS_OPTIONS.map((option) => {
                    const selected = propertyDraft.status === option;
                    return (
                      <Pressable
                        key={option}
                        onPress={() => {
                          setPropertyDraft((prev) => ({ ...prev, status: option }));
                          const mappedUseCase: PropertyUseCaseId =
                            option === 'For Sale'
                              ? 'realtor'
                              : option === 'Fix & Flip'
                                ? 'flipper'
                                : option === 'Short-Term Rental'
                                  ? 'shortTerm'
                                : option === 'Rented'
                                  ? 'rental'
                                    : option === 'Under Contract'
                                      ? 'realtor'
                                      : 'manager';
                          setDraftUseCases([mappedUseCase]);
                        }}
                        style={[localStyles.chip, selected && localStyles.chipActive]}
                      >
                        <Text style={[localStyles.chipText, selected && localStyles.chipTextActive]}>
                          {option}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            ) : null}

            {addPropertyStep === 3 ? (
              <>
                <Text style={localStyles.sectionTitle}>Property Details</Text>
                <Text style={localStyles.sectionSubheading}>Edit details about your property</Text>
                <Text style={localStyles.label}>Property Name *</Text>
                <TextInput
                  value={propertyDraft.name}
                  onChangeText={(value) => setPropertyDraft((prev) => ({ ...prev, name: value }))}
                  placeholder="Untitled Property"
                  placeholderTextColor="#94A3B8"
                  style={localStyles.input}
                />
                <Text style={localStyles.label}>Property Type *</Text>
                <View style={localStyles.dropdownWrap}>
                  <Pressable
                    style={({ pressed }) => [localStyles.dropdownField, pressed && { opacity: 0.92 }]}
                    onPress={() => setShowPropertyTypeOptions((v) => !v)}
                  >
                    <Text style={propertyDraft.propertyType ? localStyles.dropdownValue : localStyles.dropdownPlaceholder}>
                      {propertyDraft.propertyType || 'Select property type'}
                    </Text>
                    <Ionicons
                      name={showPropertyTypeOptions ? 'chevron-up' : 'chevron-down'}
                      size={16}
                      color="#64748B"
                    />
                  </Pressable>
                  {showPropertyTypeOptions ? (
                    <View style={localStyles.dropdownMenu}>
                      {PROPERTY_TYPE_OPTIONS.map((option) => (
                        <Pressable
                          key={option}
                          style={({ pressed }) => [
                            localStyles.dropdownRow,
                            pressed && { backgroundColor: '#F8FAFC' },
                          ]}
                          onPress={() => {
                            setPropertyDraft((prev) => ({ ...prev, propertyType: option }));
                            setShowPropertyTypeOptions(false);
                          }}
                        >
                          <Text style={localStyles.dropdownRowText}>{option}</Text>
                          {propertyDraft.propertyType === option ? (
                            <Ionicons name="checkmark" size={16} color="#2563EB" />
                          ) : null}
                        </Pressable>
                      ))}
                    </View>
                  ) : null}
                </View>
                <View style={localStyles.split}>
                  <TextInput
                    value={propertyDraft.beds}
                    onChangeText={(value) => setPropertyDraft((prev) => ({ ...prev, beds: value }))}
                    placeholder="Beds"
                    placeholderTextColor="#94A3B8"
                    keyboardType="numeric"
                    style={[localStyles.input, localStyles.splitInput]}
                  />
                  <TextInput
                    value={propertyDraft.baths}
                    onChangeText={(value) => setPropertyDraft((prev) => ({ ...prev, baths: value }))}
                    placeholder="Baths"
                    placeholderTextColor="#94A3B8"
                    keyboardType="numeric"
                    style={[localStyles.input, localStyles.splitInput]}
                  />
                </View>
                <TextInput
                  value={propertyDraft.sqft}
                  onChangeText={(value) => setPropertyDraft((prev) => ({ ...prev, sqft: value }))}
                  placeholder="Square feet"
                  placeholderTextColor="#94A3B8"
                  keyboardType="numeric"
                  style={localStyles.input}
                />
                <TextInput
                  value={propertyDraft.notes}
                  onChangeText={(value) => setPropertyDraft((prev) => ({ ...prev, notes: value }))}
                  placeholder="Notes (optional)"
                  placeholderTextColor="#94A3B8"
                  style={[localStyles.input, localStyles.multilineInput]}
                  multiline
                />
              </>
            ) : null}

            {addPropertyStep === 4 ? (
              <>
                <Text style={localStyles.sectionTitle}>Photos (optional)</Text>
                <Text style={localStyles.sectionSubheading}>Review & add photos</Text>
                <Pressable
                  style={({ pressed }) => [localStyles.photoPicker, pressed && { opacity: 0.86 }]}
                  accessibilityRole="button"
                  accessibilityLabel="Add photos"
                >
                  <Ionicons name="images-outline" size={22} color="#64748B" />
                  <View style={{ flex: 1 }}>
                    <Text style={localStyles.photoPickerTitle}>Add property photos</Text>
                    <Text style={localStyles.photoPickerSub}>Camera or gallery (UI ready)</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
                </Pressable>
              </>
            ) : null}

            {addPropertyStep === 5 ? (
              <>
                <Text style={localStyles.sectionTitle}>Review & Post</Text>
                <Text style={localStyles.sectionSubheading}>Final confirmation</Text>
                <View style={localStyles.reviewCard}>
                  <Text style={localStyles.reviewTitle}>{safeTrim(propertyDraft.name) || 'Untitled Property'}</Text>
                  <Text style={localStyles.reviewLine}>{safeTrim(propertyDraft.address) || 'Address not set'}</Text>
                  <Text style={localStyles.reviewLine}>
                    Status: {safeTrim(propertyDraft.status) || 'Not selected'}
                  </Text>
                  <Text style={localStyles.reviewLine}>
                    Type: {safeTrim(propertyDraft.propertyType) || 'Not set'}
                  </Text>
                  <Text style={localStyles.reviewLine}>
                    Details: {propertyDraft.beds || '-'} bd • {propertyDraft.baths || '-'} ba •{' '}
                    {propertyDraft.sqft || '-'} sqft
                  </Text>
                  {draftUseCases.length ? (
                    <Text style={localStyles.reviewLine}>Category: {draftUseCases[0]}</Text>
                  ) : null}
                </View>
              </>
            ) : null}
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const localStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  shell: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingTop: Platform.OS === 'ios' ? 62 : 20,
    paddingBottom: 10,
  },
  backBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
  },
  nextBtn: {
    minWidth: 74,
    height: 36,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563EB',
    paddingHorizontal: 16,
  },
  nextBtnDisabled: {
    backgroundColor: '#BFDBFE',
  },
  nextBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  scrollArea: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 28,
    gap: 10,
  },
  stepText: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  sectionTitle: {
    color: '#0F172A',
    fontSize: 29,
    fontWeight: '800',
    lineHeight: 34,
  },
  sectionSubheading: {
    color: '#64748B',
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 6,
  },
  label: {
    color: '#334155',
    fontSize: 14,
    fontWeight: '700',
    marginTop: 4,
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#0F172A',
  },
  multilineInput: {
    minHeight: 112,
    textAlignVertical: 'top',
  },
  split: {
    flexDirection: 'row',
    gap: 10,
  },
  splitInput: {
    flex: 1,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 8,
  },
  chip: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#FFFFFF',
  },
  chipActive: {
    borderColor: '#60A5FA',
    backgroundColor: '#EFF6FF',
  },
  chipText: {
    color: '#334155',
    fontSize: 13,
    fontWeight: '700',
  },
  chipTextActive: {
    color: '#1D4ED8',
  },
  photoPicker: {
    marginTop: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 14,
    backgroundColor: '#F8FAFC',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  photoPickerTitle: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '700',
  },
  photoPickerSub: {
    color: '#64748B',
    fontSize: 13,
    marginTop: 2,
  },
  reviewCard: {
    borderWidth: 1,
    borderColor: '#DBEAFE',
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    padding: 14,
    marginTop: 8,
    gap: 6,
  },
  reviewTitle: {
    color: '#0F172A',
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 2,
  },
  reviewLine: {
    color: '#475569',
    fontSize: 13,
    lineHeight: 19,
  },
  extractedHint: {
    color: '#64748B',
    fontSize: 12,
    marginTop: 2,
  },
  dropdownField: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dropdownPlaceholder: {
    color: '#94A3B8',
    fontSize: 15,
    flex: 1,
  },
  dropdownValue: {
    color: '#0F172A',
    fontSize: 15,
    flex: 1,
  },
  dropdownMenu: {
    position: 'absolute',
    top: 48,
    left: 0,
    right: 0,
    zIndex: 40,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  dropdownWrap: {
    position: 'relative',
  },
  dropdownRow: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dropdownRowText: {
    color: '#0F172A',
    fontSize: 13,
    fontWeight: '600',
  },
  addressSuggestMenu: {
    position: 'absolute',
    top: 48,
    left: 0,
    right: 0,
    zIndex: 40,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  addressAutocompleteWrap: {
    position: 'relative',
  },
  addressSuggestRow: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E2E8F0',
  },
  addressSuggestLabel: {
    color: '#0F172A',
    fontSize: 13,
    fontWeight: '600',
  },
  addressSuggestHint: {
    color: '#64748B',
    fontSize: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
});
