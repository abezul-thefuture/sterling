import { Ionicons } from '@expo/vector-icons';
import { useMemo } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

type CircleHubModalProps = {
  visible: boolean;
  onClose: () => void;
  styles: Record<string, any>;
  circleSearch: string;
  setCircleSearch: (value: string) => void;
  onMessageMember: (name: string) => void;
};

export function CircleHubModal({
  visible,
  onClose,
  styles,
  circleSearch,
  setCircleSearch,
  onMessageMember,
}: CircleHubModalProps) {
  const circleMembers = useMemo(
    () => [
      {
        id: 'cm-1',
        name: 'Olivia Diaz',
        role: 'Listing Agent @ Keller Williams',
        hint: 'Works in Winter Park like you',
        badge: 'Circle Builder',
      },
      {
        id: 'cm-2',
        name: 'Marcus Lee',
        role: 'Investor @ Lee Capital',
        hint: '2 mutual connections',
        badge: 'Top Referrer',
      },
      {
        id: 'cm-3',
        name: 'Camila Souza',
        role: 'Property Manager @ Harbor PM',
        hint: 'Focuses on Orlando rentals',
        badge: '',
      },
      {
        id: 'cm-4',
        name: 'Noah Patel',
        role: 'Realtor @ Compass',
        hint: 'Recent activity in Lake Nona',
        badge: '',
      },
    ],
    [],
  );

  const filteredCircleMembers = useMemo(() => {
    const q = circleSearch.trim().toLowerCase();
    if (!q) return circleMembers;
    return circleMembers.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q) ||
        m.hint.toLowerCase().includes(q),
    );
  }, [circleMembers, circleSearch]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.circleOverlay}>
        <View style={styles.circleSheet}>
          <View style={styles.circleHeader}>
            <Text style={styles.circleTitle}>Bring your peers into the Circle</Text>
            <Pressable onPress={onClose}>
              <Ionicons name="close" size={20} color="#334155" />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.circleBody}>
            <View style={styles.circleRewardCard}>
              <Text style={styles.circleRewardText}>
                You&apos;ve invited 2 people • 1 more invite = Circle Builder badge unlocked
              </Text>
              <View style={styles.circleProgressTrack}>
                <View style={styles.circleProgressFill} />
              </View>
              <Text style={styles.circleRewardSub}>
                Next reward: Monthly Orlando Insider Report
              </Text>
            </View>

            <View style={styles.circleSearchWrap}>
              <Ionicons name="search" size={15} color="#64748B" />
              <TextInput
                value={circleSearch}
                onChangeText={setCircleSearch}
                placeholder="Search realtors, investors, or PMs by name or brokerage"
                placeholderTextColor="#94A3B8"
                style={styles.circleSearchInput}
              />
            </View>

            <Text style={styles.circleSectionTitle}>People you may know</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.circleSuggestionsRow}>
                {filteredCircleMembers.slice(0, 4).map((m) => (
                  <View key={m.id} style={styles.circlePersonCard}>
                    <View style={styles.circleAvatar}>
                      <Text style={styles.circleAvatarText}>
                        {m.name
                          .split(' ')
                          .map((x) => x[0])
                          .slice(0, 2)
                          .join('')}
                      </Text>
                    </View>
                    <Text style={styles.circlePersonName}>{m.name}</Text>
                    <Text style={styles.circlePersonRole}>{m.role}</Text>
                    <Text style={styles.circlePersonHint}>{m.hint}</Text>
                    <Pressable style={styles.circleConnectBtn}>
                      <Text style={styles.circleConnectBtnText}>Connect</Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            </ScrollView>

            <Text style={styles.circleSectionTitle}>Invite someone new to the Circle</Text>
            <View style={styles.circleInviteCard}>
              <View style={styles.rowBetween}>
                <Text style={styles.itemSubtext}>https://sh.link/invite/taylorm</Text>
                <Pressable>
                  <Text style={styles.linkText}>Copy</Text>
                </Pressable>
              </View>
              <View style={styles.circleQrMock}>
                <Ionicons name="qr-code-outline" size={32} color="#334155" />
              </View>
              <View style={styles.circleShareRow}>
                {['Text', 'WhatsApp', 'Email', 'LinkedIn', 'More'].map((x) => (
                  <Pressable key={x} style={styles.circleShareChip}>
                    <Text style={styles.circleShareChipText}>{x}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={styles.circleRewardSub}>
                When they join using your link, you both get rewarded and they get instant
                access to the network.
              </Text>
            </View>

            <Text style={styles.circleSectionTitle}>Friends in the Circle</Text>
            {circleMembers.map((m) => (
              <View key={`friend-${m.id}`} style={styles.circleConnectionRow}>
                <View>
                  <Text style={styles.itemTitle}>{m.name}</Text>
                  <Text style={styles.itemSubtext}>{m.badge || 'Member'}</Text>
                </View>
                <Pressable
                  style={({ pressed }) => [
                    styles.circleMessageBtn,
                    pressed && { opacity: 0.88 },
                  ]}
                  onPress={() => onMessageMember(m.name)}
                  accessibilityRole="button"
                  accessibilityLabel={`Message ${m.name}`}
                >
                  <Text style={styles.circleMessageBtnText}>Message</Text>
                </Pressable>
              </View>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
