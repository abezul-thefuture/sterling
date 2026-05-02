import { Ionicons } from '@expo/vector-icons';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { CommunityCategory, CommunityVisibility } from './types';

type CreateCommunityModalProps = {
  visible: boolean;
  categories: CommunityCategory[];
  step: number;
  setStep: (step: number) => void;
  selectedCategory: CommunityCategory;
  onSelectCategory: (category: CommunityCategory) => void;
  visibility: CommunityVisibility;
  onSelectVisibility: (visibility: CommunityVisibility) => void;
  communityName: string;
  onChangeCommunityName: (value: string) => void;
  communityDescription: string;
  onChangeCommunityDescription: (value: string) => void;
  onClose: () => void;
  onCreate: () => void;
};

export function CreateCommunityModal({
  visible,
  categories,
  step,
  setStep,
  selectedCategory,
  onSelectCategory,
  visibility,
  onSelectVisibility,
  communityName,
  onChangeCommunityName,
  communityDescription,
  onChangeCommunityDescription,
  onClose,
  onCreate,
}: CreateCommunityModalProps) {
  const categoryOptions = categories;
  const visibilityOptions: Array<{
    id: CommunityVisibility;
    title: string;
    subtitle: string;
    icon: keyof typeof Ionicons.glyphMap;
  }> = [
    { id: 'public', title: 'Public', subtitle: 'Anyone can find and join', icon: 'earth-outline' },
    {
      id: 'restricted',
      title: 'Restricted',
      subtitle: 'Visible to all, join requests need approval',
      icon: 'shield-checkmark-outline',
    },
    { id: 'private', title: 'Private', subtitle: 'Invite-only and hidden from search', icon: 'lock-closed-outline' },
  ];
  const descriptionLimit = 150;
  const descriptionCount = communityDescription.length;
  const canNext = step === 1 ? Boolean(selectedCategory) : step === 2 ? Boolean(visibility) : Boolean(communityName.trim());
  const canCreate = Boolean(communityName.trim());
  const isFinalStep = step === 3;
  const topRightLabel = isFinalStep ? 'Create' : 'Next';

  const handleTopRightPress = () => {
    if (isFinalStep) {
      if (canCreate) onCreate();
      return;
    }
    if (canNext) setStep(step + 1);
  };

  const heading =
    step === 1
      ? 'What is the community about?'
      : step === 2
        ? 'Choose community type'
        : 'Community details';
  const subheading =
    step === 1
      ? 'Choose a topic to help others find your community'
      : step === 2
        ? 'This controls who can discover and join your community.'
        : 'Pick a clear name and short description so members know what to expect.';

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <KeyboardAvoidingView
          style={styles.card}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
        >
          <View style={styles.headerRow}>
            <Pressable
              style={styles.backBtn}
              onPress={() => (step > 1 ? setStep(step - 1) : onClose())}
              accessibilityRole="button"
              accessibilityLabel={step > 1 ? 'Previous step' : 'Close create community'}
            >
              <Ionicons name="arrow-back" size={21} color="#0F172A" />
            </Pressable>
            <Pressable
              style={[
                styles.nextBtn,
                (!canNext || (isFinalStep && !canCreate)) && styles.nextBtnDisabled,
              ]}
              onPress={handleTopRightPress}
              disabled={!canNext || (isFinalStep && !canCreate)}
            >
              <Text style={styles.nextBtnText}>{topRightLabel}</Text>
            </Pressable>
          </View>

          <ScrollView
            style={styles.scrollArea}
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.sectionTitle}>{heading}</Text>
            <Text style={styles.sectionSubheading}>{subheading}</Text>

            {step === 1 ? (
              <View style={styles.categoryChipWrap}>
                {categoryOptions.map((category) => {
                  const selected = selectedCategory === category;
                  return (
                    <Pressable
                      key={category}
                      onPress={() => onSelectCategory(category)}
                      style={[styles.categoryChip, selected && styles.categoryChipActive]}
                    >
                      <Text style={[styles.categoryChipText, selected && styles.categoryChipTextActive]}>
                        {category}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            {step === 2 ? (
              <View style={styles.visibilityList}>
                {visibilityOptions.map((option) => {
                  const selected = visibility === option.id;
                  return (
                    <Pressable
                      key={option.id}
                      onPress={() => onSelectVisibility(option.id)}
                      style={[styles.visibilityCard, selected && styles.visibilityCardActive]}
                    >
                      <Ionicons
                        name={option.icon}
                        size={18}
                        color={selected ? '#1D4ED8' : '#334155'}
                      />
                      <View style={styles.visibilityTextWrap}>
                        <Text style={[styles.visibilityTitle, selected && styles.visibilityTitleActive]}>
                          {option.title}
                        </Text>
                        <Text style={styles.visibilitySubtitle}>{option.subtitle}</Text>
                      </View>
                      {selected ? <Ionicons name="checkmark-circle" size={18} color="#1D4ED8" /> : null}
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            {step === 3 ? (
              <View style={styles.detailsWrap}>
                <Text style={styles.label}>Community Name</Text>
                <TextInput
                  value={communityName}
                  onChangeText={onChangeCommunityName}
                  placeholder="Orlando Off-Market Properties"
                  placeholderTextColor="#94A3B8"
                  style={styles.input}
                />
                <Text style={styles.label}>Short Description (max 150 chars)</Text>
                <TextInput
                  value={communityDescription}
                  onChangeText={(text) => onChangeCommunityDescription(text.slice(0, descriptionLimit))}
                  placeholder="A place to share and discuss off-market deals in Orlando and surrounding areas."
                  placeholderTextColor="#94A3B8"
                  style={[styles.input, styles.multilineInput]}
                  multiline
                />
                <Text style={styles.charCount}>{descriptionCount}/{descriptionLimit}</Text>
              </View>
            ) : null}
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  card: {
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
    shadowColor: '#2563EB',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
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
    flex: 1,
    paddingHorizontal: 18,
    paddingTop: 20,
    paddingBottom: 24,
  },
  sectionTitle: {
    color: '#0F172A',
    fontSize: 25,
    fontWeight: '800',
    marginBottom: 8,
  },
  sectionSubheading: {
    color: '#64748B',
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 16,
  },
  categoryChipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  categoryChip: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 8,
    paddingHorizontal: 11,
    paddingVertical: 7,
    backgroundColor: '#FFFFFF',
  },
  categoryChipActive: {
    borderColor: '#60A5FA',
    backgroundColor: '#EFF6FF',
  },
  categoryChipText: {
    color: '#334155',
    fontSize: 13,
    fontWeight: '600',
  },
  categoryChipTextActive: {
    color: '#1D4ED8',
  },
  visibilityList: { gap: 10 },
  visibilityCard: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  visibilityCardActive: {
    borderColor: '#60A5FA',
    backgroundColor: '#EFF6FF',
  },
  visibilityTextWrap: {
    flex: 1,
  },
  visibilityTitle: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '700',
  },
  visibilityTitleActive: {
    color: '#1D4ED8',
  },
  visibilitySubtitle: {
    color: '#64748B',
    fontSize: 13,
    marginTop: 2,
  },
  detailsWrap: {
    gap: 8,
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
    minHeight: 120,
    textAlignVertical: 'top',
  },
  charCount: {
    alignSelf: 'flex-end',
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 4,
  },
});
