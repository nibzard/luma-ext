// ABOUTME: Background service worker for the Luma Event Exporter extension
// ABOUTME: Handles API calls, cookie extraction, data processing, and CSV generation

// Listen for messages from popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'exportEvents') {
    handleExport()
      .then(result => sendResponse(result))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true; // Will respond asynchronously
  } else if (request.action === 'exportUniqueUsers') {
    handleUniqueExport()
      .then(result => sendResponse(result))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true; // Will respond asynchronously
  }
});

// Main export handler (full details, all participants)
async function handleExport() {
  try {
    // Step 1: Get Luma authentication cookies
    const cookies = await getLumaCookies();
    if (!cookies) {
      throw new Error('Not logged in to Luma. Please log in at luma.com first.');
    }

    // Step 2: Fetch all events
    const events = await fetchEvents(cookies);
    if (!events || events.length === 0) {
      throw new Error('No events found. Make sure you have events at luma.com/home');
    }

    // Step 3: Fetch all participants for each event
    console.log(`[EXPORT] Found ${events.length} total events`);
    const allParticipants = [];
    let successCount = 0;
    let failedCount = 0;

    for (const event of events) {
      const participants = await fetchEventParticipants(event, cookies);
      allParticipants.push(...participants);
      console.log(`[EVENT] ${event.event.name}: ${participants.length} participants extracted`);
    }

    console.log(`[EXPORT] Total participants collected: ${allParticipants.length}`);

    // Step 4: Generate CSV
    const csv = generateCSV(allParticipants);

    // Step 5: Download CSV
    await downloadCSV(csv, 'luma-participants');

    return {
      success: true,
      eventCount: events.length,
      participantCount: allParticipants.length
    };
  } catch (error) {
    console.error('Export error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

// Unique users export handler
async function handleUniqueExport() {
  try {
    // Step 1: Get Luma authentication cookies
    const cookies = await getLumaCookies();
    if (!cookies) {
      throw new Error('Not logged in to Luma. Please log in at luma.com first.');
    }

    // Step 2: Fetch all events
    const events = await fetchEvents(cookies);
    if (!events || events.length === 0) {
      throw new Error('No events found. Make sure you have events at luma.com/home');
    }

    // Step 3: Fetch all participants for each event
    console.log(`[UNIQUE EXPORT] Found ${events.length} total events`);
    const allParticipants = [];

    for (const event of events) {
      const participants = await fetchEventParticipants(event, cookies);
      allParticipants.push(...participants);
      console.log(`[EVENT] ${event.event.name}: ${participants.length} participants extracted`);
    }

    console.log(`[UNIQUE EXPORT] Total participants collected: ${allParticipants.length}`);

    // Step 4: Deduplicate by user_api_id
    const uniqueUsers = deduplicateUsers(allParticipants);
    console.log(`[UNIQUE EXPORT] Deduplicated to ${uniqueUsers.length} unique users`);

    // Step 5: Generate unique users CSV
    const csv = generateUniqueUsersCSV(uniqueUsers);

    // Step 6: Download CSV
    await downloadCSV(csv, 'luma-unique-users');

    return {
      success: true,
      eventCount: events.length,
      uniqueUserCount: uniqueUsers.length
    };
  } catch (error) {
    console.error('Unique export error:', error);
    return {
      success: false,
      error: error.message
    };
  }
}

// Get Luma cookies from browser
async function getLumaCookies() {
  try {
    const cookies = await chrome.cookies.getAll({ domain: '.luma.com' });

    // Build cookie string for API requests
    const cookieString = cookies.map(c => `${c.name}=${c.value}`).join('; ');

    // Check if we have the auth session key
    const hasAuth = cookies.some(c => c.name === 'luma.auth-session-key');

    return hasAuth ? cookieString : null;
  } catch (error) {
    console.error('Error getting cookies:', error);
    return null;
  }
}

// Fetch events from Luma API
async function fetchEvents(cookies) {
  try {
    const response = await fetch('https://api2.luma.com/search/get-results?query=', {
      method: 'GET',
      headers: {
        'accept': '*/*',
        'accept-language': 'en-GB',
        'cookie': cookies,
        'x-luma-client-type': 'luma-web',
        'origin': 'https://luma.com',
        'referer': 'https://luma.com/'
      }
    });

    if (!response.ok) {
      throw new Error(`API request failed: ${response.status}`);
    }

    const data = await response.json();
    return data.events || [];
  } catch (error) {
    console.error('Error fetching events:', error);
    throw error;
  }
}

// Fetch all participants for a single event
async function fetchEventParticipants(eventData, cookies) {
  const participants = [];
  const event = eventData.event;
  const eventApiId = event.api_id;
  const eventName = event.name || 'Unknown Event';

  console.log(`\n[${eventApiId}] ${eventName}`);
  console.log(`  - Guest count: ${eventData.guest_count}`);
  console.log(`  - Show guest list: ${event.show_guest_list}`);
  console.log(`  - Hosts: ${eventData.hosts?.length || 0}`);
  console.log(`  - Featured guests: ${eventData.featured_guests?.length || 0}`);

  // Add hosts
  if (eventData.hosts && eventData.hosts.length > 0) {
    for (const host of eventData.hosts) {
      participants.push(createParticipantRecord(event, host, 'host', eventData));
    }
  }

  // Add featured guests (we have these already)
  if (eventData.featured_guests && eventData.featured_guests.length > 0) {
    for (const guest of eventData.featured_guests) {
      participants.push(createParticipantRecord(event, guest, 'featured_guest', eventData));
    }
  }

  // Try to fetch ALL guests using the guest list API
  // Note: This endpoint may require the event to have show_guest_list enabled
  if (event.show_guest_list) {
    console.log(`  - Attempting to fetch full guest list...`);
    try {
      // Extract ticket_key if available (may be needed for guest list access)
      const ticketKey = event.ticket_key || eventData.ticket_key || null;
      const allGuests = await fetchAllEventGuests(eventApiId, cookies, ticketKey);
      console.log(`  - ✓ Fetched ${allGuests.length} guests from API`);

      let addedCount = 0;
      for (const guest of allGuests) {
        // Skip if already added as host or featured guest
        if (!participants.some(p => p.user_api_id === guest.api_id)) {
          participants.push(createParticipantRecord(event, guest, 'guest', eventData));
          addedCount++;
        }
      }
      console.log(`  - ✓ Added ${addedCount} new guests (${allGuests.length - addedCount} duplicates skipped)`);
    } catch (error) {
      console.warn(`  - ✗ Could not fetch guest list: ${error.message}`);
      // Continue with just hosts and featured guests
    }
  } else {
    console.log(`  - ⊗ Skipping guest list (show_guest_list=false)`);
  }

  console.log(`  - Total participants: ${participants.length}\n`);
  return participants;
}

// Fetch all guests for an event with pagination support
async function fetchAllEventGuests(eventApiId, cookies, ticketKey = null) {
  const allGuests = [];
  let paginationCursor = null;
  const paginationLimit = 100;
  let pageNum = 0;

  try {
    do {
      pageNum++;
      // Build URL with pagination
      let url = `https://api2.luma.com/event/get-guest-list?event_api_id=${eventApiId}&pagination_limit=${paginationLimit}`;
      if (ticketKey) {
        url += `&ticket_key=${ticketKey}`;
      }
      if (paginationCursor) {
        url += `&pagination_cursor=${paginationCursor}`;
      }

      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'accept': '*/*',
          'accept-language': 'en-GB',
          'cookie': cookies,
          'x-luma-client-type': 'luma-web',
          'origin': 'https://luma.com',
          'referer': 'https://luma.com/'
        }
      });

      if (!response.ok) {
        // Try to get error details from response body
        let errorDetail = '';
        try {
          const errorData = await response.json();
          errorDetail = errorData.message || errorData.error || JSON.stringify(errorData);
        } catch (e) {
          errorDetail = await response.text();
        }
        throw new Error(`Guest list API returned ${response.status}${errorDetail ? ': ' + errorDetail : ''}`);
      }

      const data = await response.json();

      // Extract guests from response
      // The API returns entries with nested user objects: { entries: [{ user: {...}, api_id: "..." }] }
      let guests = [];
      if (data.entries) {
        // Extract the user object from each entry
        guests = data.entries.map(entry => entry.user);
      } else if (data.guests) {
        guests = data.guests;
      } else if (data.users) {
        guests = data.users;
      }

      allGuests.push(...guests);
      console.log(`    Page ${pageNum}: fetched ${guests.length} guests (total so far: ${allGuests.length})`);

      // Check for pagination
      paginationCursor = data.has_more ? data.next_cursor : null;

    } while (paginationCursor);

    console.log(`    Pagination complete: ${pageNum} pages, ${allGuests.length} total guests`);
    return allGuests;
  } catch (error) {
    console.warn(`Could not fetch guest list for ${eventApiId}:`, error.message);
    return [];
  }
}

// Create a participant record with all fields
function createParticipantRecord(event, user, role, eventData) {
  // Helper function to check if a handle is valid (not a placeholder)
  const isValidHandle = (handle) => {
    if (!handle) return false;
    const cleanHandle = handle.replace(/^[@/]/, '').toLowerCase().trim();

    // List of common placeholder/invalid handles
    const invalidHandles = [
      'n', 'na', 'x', 'non', 'none', 'null', 'undefined',
      'no', 'nope', 'nah', 'nothing', 'test', 'unknown',
      'n/a', 'na', 'nil', 'blank', 'empty', '-', '_'
    ];

    // Check if handle is in invalid list or too short
    if (invalidHandles.includes(cleanHandle) || cleanHandle.length <= 1) {
      return false;
    }

    return true;
  };

  // Helper functions to format social media URLs
  const formatTwitterUrl = (handle) => {
    if (!handle || !isValidHandle(handle)) return '';
    // Remove @ if present
    const cleanHandle = handle.replace(/^@/, '');
    return `https://x.com/${cleanHandle}`;
  };

  const formatLinkedInUrl = (handle) => {
    if (!handle || !isValidHandle(handle)) return '';
    // If it already starts with /in/ or /company/, just prepend domain
    if (handle.startsWith('/')) {
      return `https://linkedin.com${handle}`;
    }
    // Otherwise assume it's a profile and add /in/
    return `https://linkedin.com/in/${handle}`;
  };

  const formatInstagramUrl = (handle) => {
    if (!handle || !isValidHandle(handle)) return '';
    // Remove @ if present
    const cleanHandle = handle.replace(/^@/, '');
    return `https://instagram.com/${cleanHandle}`;
  };

  const formatTikTokUrl = (handle) => {
    if (!handle || !isValidHandle(handle)) return '';
    // Remove @ if present
    const cleanHandle = handle.replace(/^@/, '');
    return `https://tiktok.com/@${cleanHandle}`;
  };

  const formatYouTubeUrl = (handle) => {
    if (!handle || !isValidHandle(handle)) return '';
    // Handle different YouTube handle formats
    // Could be: @channelname, channelname, /c/channelname, /user/username
    if (handle.startsWith('http')) return handle; // Already a full URL
    if (handle.startsWith('/')) return `https://youtube.com${handle}`;
    if (handle.startsWith('@')) return `https://youtube.com/${handle}`;
    // Otherwise assume it's a handle and add @
    return `https://youtube.com/@${handle}`;
  };

  return {
    // Event details
    event_name: event.name || '',
    event_date: event.start_at || '',
    event_end_date: event.end_at || '',
    event_url: `https://luma.com/${event.url}`,
    event_api_id: event.api_id || '',
    event_location_type: event.location_type || '',
    event_timezone: event.timezone || '',
    event_visibility: event.visibility || '',
    event_guest_count: eventData.guest_count || 0,

    // Participant role
    role: role,

    // User details
    user_api_id: user.api_id || '',
    name: user.name || '',
    username: user.username || '',
    bio_short: user.bio_short || '',
    avatar_url: user.avatar_url || '',
    website: user.website || '',
    timezone: user.timezone || '',
    is_verified: user.is_verified || false,
    last_online_at: user.last_online_at || '',

    // Social media handles (converted to full URLs)
    twitter_handle: formatTwitterUrl(user.twitter_handle),
    linkedin_handle: formatLinkedInUrl(user.linkedin_handle),
    instagram_handle: formatInstagramUrl(user.instagram_handle),
    tiktok_handle: formatTikTokUrl(user.tiktok_handle),
    youtube_handle: formatYouTubeUrl(user.youtube_handle),

    // Calendar info (if event is from a calendar)
    calendar_name: eventData.calendar?.name || '',
    calendar_slug: eventData.calendar?.slug || ''
  };
}

// Generate CSV from participants data
function generateCSV(participants) {
  // CSV headers
  const headers = [
    'Event Name',
    'Event Date',
    'Event End Date',
    'Event URL',
    'Event API ID',
    'Event Location Type',
    'Event Timezone',
    'Event Visibility',
    'Event Guest Count',
    'Role',
    'User API ID',
    'Name',
    'Username',
    'Bio',
    'Avatar URL',
    'Website',
    'Timezone',
    'Is Verified',
    'Last Online',
    'Twitter URL',
    'LinkedIn URL',
    'Instagram URL',
    'TikTok URL',
    'YouTube URL',
    'Calendar Name',
    'Calendar Slug'
  ];

  // Build CSV rows
  const rows = participants.map(p => [
    p.event_name,
    p.event_date,
    p.event_end_date,
    p.event_url,
    p.event_api_id,
    p.event_location_type,
    p.event_timezone,
    p.event_visibility,
    p.event_guest_count,
    p.role,
    p.user_api_id,
    p.name,
    p.username,
    p.bio_short,
    p.avatar_url,
    p.website,
    p.timezone,
    p.is_verified,
    p.last_online_at,
    p.twitter_handle,
    p.linkedin_handle,
    p.instagram_handle,
    p.tiktok_handle,
    p.youtube_handle,
    p.calendar_name,
    p.calendar_slug
  ]);

  // Escape CSV values (handle commas, quotes, newlines)
  const escapeCsvValue = (value) => {
    if (value === null || value === undefined) return '';
    const stringValue = String(value);
    if (stringValue.includes(',') || stringValue.includes('"') || stringValue.includes('\n')) {
      return `"${stringValue.replace(/"/g, '""')}"`;
    }
    return stringValue;
  };

  // Build CSV string
  const csvLines = [
    headers.map(escapeCsvValue).join(','),
    ...rows.map(row => row.map(escapeCsvValue).join(','))
  ];

  return csvLines.join('\n');
}

// Deduplicate users by user_api_id
function deduplicateUsers(participants) {
  const uniqueUsersMap = new Map();

  for (const participant of participants) {
    const userId = participant.user_api_id;
    if (!userId) continue; // Skip entries without user_api_id

    // If we haven't seen this user before, or if this is a host/featured_guest (higher priority roles)
    if (!uniqueUsersMap.has(userId) ||
        (participant.role === 'host' && uniqueUsersMap.get(userId).role !== 'host')) {
      uniqueUsersMap.set(userId, participant);
    }
  }

  return Array.from(uniqueUsersMap.values());
}

// Generate CSV for unique users (name and social links first)
function generateUniqueUsersCSV(users) {
  // CSV headers - starting with name and social links
  const headers = [
    'Name',
    'Username',
    'Twitter URL',
    'LinkedIn URL',
    'Instagram URL',
    'TikTok URL',
    'YouTube URL',
    'Website',
    'Bio',
    'User API ID',
    'Avatar URL',
    'Timezone',
    'Is Verified',
    'Last Online'
  ];

  // Build CSV rows
  const rows = users.map(p => [
    p.name,
    p.username,
    p.twitter_handle,
    p.linkedin_handle,
    p.instagram_handle,
    p.tiktok_handle,
    p.youtube_handle,
    p.website,
    p.bio_short,
    p.user_api_id,
    p.avatar_url,
    p.timezone,
    p.is_verified,
    p.last_online_at
  ]);

  // Escape CSV values (handle commas, quotes, newlines)
  const escapeCsvValue = (value) => {
    if (value === null || value === undefined) return '';
    const stringValue = String(value);
    if (stringValue.includes(',') || stringValue.includes('"') || stringValue.includes('\n')) {
      return `"${stringValue.replace(/"/g, '""')}"`;
    }
    return stringValue;
  };

  // Build CSV string
  const csvLines = [
    headers.map(escapeCsvValue).join(','),
    ...rows.map(row => row.map(escapeCsvValue).join(','))
  ];

  return csvLines.join('\n');
}

// Download CSV file
async function downloadCSV(csvContent, filePrefix = 'luma-participants') {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5);
  const filename = `${filePrefix}-${timestamp}.csv`;

  // Use data URI instead of Blob URL (service workers don't support URL.createObjectURL)
  const dataUri = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csvContent);

  await chrome.downloads.download({
    url: dataUri,
    filename: filename,
    saveAs: true
  });
}
