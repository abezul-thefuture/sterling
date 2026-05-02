export type InboxSubTab = 'notifications' | 'chat';

/** In Chat: other RE professionals vs vendor / trades conversations. */
export type InboxChatFilter = 'professionals' | 'vendors';

/** Vendor chat threads must refer to a service request the vendor is hired or scheduled for. */
export type LinkedServiceRequest = {
  id: string;
  shortTitle: string;
  propertyLine: string;
  statusLabel: string;
};
