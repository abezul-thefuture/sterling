import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated } from 'react-native';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Community } from '../features/communities/types';

type HomeComposeOverlayProps = {
  styles: Record<string, any>;
  progress: Animated.Value;
  composeDraft: string;
  setComposeDraft: (value: string) => void;
  userInitials: string;
  closeHomeComposer: () => void;
  onPost: () => void;
  myCommunities: Community[];
  activeCommunityId: string | null;
  onSelectCommunity: (communityId: string) => void;
};

export function HomeComposeOverlay({
  styles,
  progress,
  composeDraft,
  setComposeDraft,
  userInitials,
  closeHomeComposer,
  onPost,
  myCommunities,
  activeCommunityId,
  onSelectCommunity,
}: HomeComposeOverlayProps) {
  const titleInputRef = useRef<TextInput>(null);
  const insets = useSafeAreaInsets();
  const [communityDropdownOpen, setCommunityDropdownOpen] = useState(false);
  const [selectedCommunityId, setSelectedCommunityId] = useState<string | null>(activeCommunityId);

  const joinedCommunities = useMemo(
    () => myCommunities.filter((community) => community.joined !== false),
    [myCommunities],
  );

  useEffect(() => {
    const preferredId =
      activeCommunityId && joinedCommunities.some((community) => community.id === activeCommunityId)
        ? activeCommunityId
        : joinedCommunities[0]?.id ?? null;
    setSelectedCommunityId((prev) => (prev === preferredId ? prev : preferredId));
  }, [activeCommunityId, joinedCommunities]);

  useEffect(() => {
    const timer = setTimeout(() => {
      titleInputRef.current?.focus();
    }, 40);
    return () => clearTimeout(timer);
  }, []);

  const selectedCommunity = useMemo(
    () => joinedCommunities.find((community) => community.id === selectedCommunityId) ?? null,
    [joinedCommunities, selectedCommunityId],
  );

  return (
    <Animated.View
      style={[
        styles.homeComposeOverlay as StyleProp<ViewStyle>,
        {
          opacity: progress,
          transform: [
            {
              translateY: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [28, 0],
              }),
            },
          ],
        },
      ]}
    >
      <KeyboardAvoidingView
        style={styles.homeComposeKeyboard}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
        <View style={styles.homeComposeFill}>
          <View style={[styles.homeComposeHeader, { paddingTop: Math.max(8, insets.top) }]}>
            <Pressable
              style={({ pressed }) => [styles.homeComposeHeaderIcon, pressed && { opacity: 0.65 }]}
              onPress={closeHomeComposer}
              accessibilityRole="button"
              accessibilityLabel="Close composer"
            >
              <Ionicons name="close" size={24} color="#0F172A" />
            </Pressable>
            <View style={{ flex: 1 }} />
            <Pressable
              style={({ pressed }) => [
                styles.homeComposePostBtn,
                !composeDraft.trim() && styles.homeComposePostBtnDisabled,
                pressed && composeDraft.trim() ? { opacity: 0.88 } : null,
              ]}
              onPress={onPost}
              accessibilityRole="button"
              accessibilityLabel="Post"
              disabled={!composeDraft.trim()}
            >
              <Text
                style={[
                  styles.homeComposePostLabel,
                  !composeDraft.trim() && styles.homeComposePostLabelDisabled,
                ]}
              >
                Post
              </Text>
            </Pressable>
          </View>

          <View style={styles.homeComposeBodyFlex}>
            <View style={[styles.homeComposeCommunityRow, communityDropdownOpen && styles.homeComposeCommunityRowOpen]}>
              <Pressable
                style={({ pressed }) => [
                  styles.homeComposeCommunityChip,
                  communityDropdownOpen && styles.homeComposeCommunityChipActive,
                  pressed && { opacity: 0.9 },
                ]}
                onPress={() => {
                  if (!joinedCommunities.length) return;
                  setCommunityDropdownOpen((prev) => !prev);
                }}
                accessibilityRole="button"
                accessible
                accessibilityLabel={`Select a community, posting as ${userInitials}`}
                disabled={!joinedCommunities.length}
              >
                <View style={styles.homeComposeCommunityIconWrap}>
                  <Text style={styles.homeComposeCommunityIconText}>r/</Text>
                </View>
                <Text style={styles.homeComposeCommunityChipText}>
                  {selectedCommunity?.name ?? 'Select a community'}
                </Text>
                <Ionicons name={communityDropdownOpen ? 'chevron-up' : 'chevron-down'} size={16} color="#0F172A" />
              </Pressable>
              {communityDropdownOpen ? (
                <>
                  <Pressable style={styles.homeComposeCommunityDismissLayer} onPress={() => setCommunityDropdownOpen(false)} />
                  <View style={styles.homeComposeCommunityDropdown}>
                    {joinedCommunities.map((community) => {
                      const selected = community.id === selectedCommunityId;
                      return (
                        <Pressable
                          key={community.id}
                          style={({ pressed }) => [
                            styles.homeComposeCommunityOption,
                            selected && styles.homeComposeCommunityOptionSelected,
                            pressed && { opacity: 0.86 },
                          ]}
                          onPress={() => {
                            setSelectedCommunityId(community.id);
                            setCommunityDropdownOpen(false);
                            onSelectCommunity(community.id);
                          }}
                          accessibilityRole="button"
                          accessibilityLabel={`Post in ${community.name}`}
                        >
                          <Text
                            style={[
                              styles.homeComposeCommunityOptionText,
                              selected && styles.homeComposeCommunityOptionTextSelected,
                            ]}
                            numberOfLines={1}
                          >
                            {community.name}
                          </Text>
                          {selected ? <Ionicons name="checkmark" size={16} color="#1D4ED8" /> : null}
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              ) : null}
            </View>
            <View style={styles.homeComposeInputStack}>
              <TextInput
                ref={titleInputRef}
                style={styles.homeComposeTitleInput}
                placeholder="Start with a title"
                placeholderTextColor="#64748B"
                value={composeDraft}
                onChangeText={setComposeDraft}
                accessibilityLabel="Post title"
                returnKeyType="next"
                autoFocus
              />
              <TextInput
                style={styles.homeComposeDetailsInput}
                placeholder="Add some details (optional)"
                placeholderTextColor="#94A3B8"
                multiline
                scrollEnabled={false}
                textAlignVertical="top"
                accessibilityLabel="Post details"
              />
            </View>
          </View>

          <View style={[styles.homeComposeToolbar, { paddingBottom: Math.max(10, insets.bottom + 6) }]}>
            <Pressable
              style={({ pressed }) => [styles.homeComposeToolbarBtn, pressed && { opacity: 0.65 }]}
              accessibilityRole="button"
              accessibilityLabel="Add media"
            >
              <Ionicons name="image-outline" size={22} color="#2563EB" />
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.homeComposeToolbarBtn, pressed && { opacity: 0.65 }]}
              accessibilityRole="button"
              accessibilityLabel="Add GIF"
            >
              <Ionicons name="film-outline" size={22} color="#2563EB" />
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.homeComposeToolbarBtn, pressed && { opacity: 0.65 }]}
              accessibilityRole="button"
              accessibilityLabel="Emoji"
            >
              <Ionicons name="list-outline" size={22} color="#2563EB" />
            </Pressable>
            <View style={styles.homeComposeToolbarDivider} />
            <Pressable
              style={({ pressed }) => [styles.homeComposeToolbarBtn, pressed && { opacity: 0.65 }]}
              accessibilityRole="button"
              accessibilityLabel="Text tools"
            >
              <Text style={styles.homeComposeToolbarAa}>Aa</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Animated.View>
  );
}
