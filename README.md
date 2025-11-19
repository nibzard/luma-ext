# Luma Event Exporter - Chrome Extension

Export all participants from your Luma events to CSV with complete details including social media handles and event information.

## Features

- **Complete Participant Export**: Exports ALL participants (hosts, featured guests, and all attendees)
- **Rich Data**: Includes name, username, bio, social media handles (Twitter, LinkedIn, Instagram, TikTok, YouTube), website, and more
- **Event Context**: Each row includes event details (name, date, URL, location type, guest count)
- **Multi-Event Support**: Export participants from multiple events at once
- **Duplicate Handling**: Same person at multiple events = multiple CSV rows
- **One-Click Export**: Simple popup interface with automatic CSV download
- **Session-Based Auth**: Uses your existing Luma login session (no manual token entry)

## Installation

### Step 1: Generate Icon Files

Before installing the extension, you need to generate the icon files:

1. Open `icons/generate-icons.html` in your browser
2. Click each download button to save the three icon files:
   - `icon16.png`
   - `icon48.png`
   - `icon128.png`
3. Save these files in the `icons/` directory

### Step 2: Load Extension in Chrome

1. Open Chrome and go to `chrome://extensions/`
2. Enable **Developer mode** (toggle in top-right corner)
3. Click **Load unpacked**
4. Select the `luma-ext` directory
5. The extension should now appear in your extensions list

### Step 3: Pin the Extension (Optional)

1. Click the puzzle piece icon in Chrome toolbar
2. Find "Luma Event Exporter"
3. Click the pin icon to keep it visible

## Usage

### Basic Export

1. **Log in to Luma**: Make sure you're logged in at [luma.com](https://luma.com)
2. **Navigate to Events**: Go to your Luma home page or any page with events
3. **Click Extension**: Click the Luma Event Exporter icon in your toolbar
4. **Export**: Click the "Export to CSV" button
5. **Save File**: Choose where to save the CSV file

### What Gets Exported

The extension exports all participants from events visible on your Luma home page, including:

- **Hosts**: Event organizers and co-hosts
- **Featured Guests**: Highlighted attendees
- **All Guests**: Complete attendee list (when available)

### CSV Format

Each row represents one person at one event. Columns include:

**Event Information:**
- Event Name
- Event Date
- Event End Date
- Event URL
- Event API ID
- Event Location Type
- Event Timezone
- Event Visibility
- Event Guest Count
- Calendar Name
- Calendar Slug

**Participant Information:**
- Role (host, featured_guest, or guest)
- User API ID
- Name
- Username
- Bio
- Avatar URL
- Website
- Timezone
- Is Verified
- Last Online

**Social Media:**
- Twitter Handle
- LinkedIn Handle
- Instagram Handle
- TikTok Handle
- YouTube Handle

### Example Output

```csv
Event Name,Event Date,Event End Date,Event URL,Event API ID,Event Location Type,...,Name,Username,Twitter,LinkedIn
"AI Builders Meetup",2025-11-22T00:00:00.000Z,2025-11-22T03:00:00.000Z,https://luma.com/abc123,evt-abc123,offline,...,John Doe,johndoe,johndoe,/in/johndoe
"AI Builders Meetup",2025-11-22T00:00:00.000Z,2025-11-22T03:00:00.000Z,https://luma.com/abc123,evt-abc123,offline,...,Jane Smith,janesmith,janesmith,/in/janesmith
```

## Troubleshooting

### "Not logged in to Luma" Error

**Solution**:
1. Go to [luma.com](https://luma.com) and make sure you're logged in
2. Refresh the page
3. Try the export again

### "No events found" Error

**Possible causes:**
- You haven't registered for any events
- You're not on a page with event data
- Your Luma session expired

**Solution**:
1. Make sure you have events at luma.com/home
2. Refresh the page
3. Re-login to Luma if needed

### Export Only Shows Featured Guests

This can happen if:
- Event has `show_guest_list: false` (guest list is hidden)
- Event requires approval and full guest list isn't accessible via API

The extension will always export:
- All hosts
- All featured guests (typically 10 per event)
- All regular guests (if accessible)

### Extension Not Working

1. **Check Chrome Version**: Make sure you're using Chrome 88 or later (Manifest V3 support)
2. **Reload Extension**:
   - Go to `chrome://extensions/`
   - Click the refresh icon on the Luma Event Exporter card
3. **Check Console**:
   - Right-click the extension icon → Inspect popup
   - Check for error messages in the console
4. **Verify Permissions**: Make sure the extension has permissions for `luma.com` and `api2.luma.com`

## API Limitations

The Luma API may have some limitations:

1. **Rate Limiting**: If exporting many events, the API might rate-limit requests
2. **Guest List Privacy**: Some events hide their full guest list, so only hosts and featured guests will be exported
3. **Authentication**: Requires active Luma session cookies

## Privacy & Security

- **No Data Collection**: This extension does NOT collect, store, or transmit your data to any third party
- **Local Processing**: All API calls are made directly from your browser to Luma's API
- **Cookie Usage**: Uses your existing Luma session cookies only for API authentication
- **Open Source**: All code is visible and can be reviewed in this repository

## Technical Details

### Architecture

- **Manifest Version**: V3
- **Service Worker**: `background.js` handles API calls and CSV generation
- **Popup**: `popup.html` + `popup.js` for user interface
- **Permissions**: `cookies`, `downloads`, `activeTab`

### API Endpoints Used

- `https://api2.luma.com/search/get-results` - Fetch events
- `https://api2.luma.com/event/get-guests` - Fetch full guest lists (when available)

### File Structure

```
luma-ext/
├── manifest.json          # Extension configuration
├── background.js          # Service worker (API calls, CSV generation)
├── popup.html             # Extension popup UI
├── popup.js               # Popup interaction logic
├── popup.css              # Popup styling
├── icons/
│   ├── generate-icons.html   # Icon generator tool
│   ├── icon.svg              # SVG source icon
│   ├── icon16.png            # 16x16 PNG icon
│   ├── icon48.png            # 48x48 PNG icon
│   └── icon128.png           # 128x128 PNG icon
└── README.md              # This file
```

## Development

### Making Changes

1. Edit the source files
2. Go to `chrome://extensions/`
3. Click the refresh icon on the extension card
4. Test your changes

### Debugging

**Popup Debugging:**
- Right-click extension icon → Inspect popup
- Console logs appear in the popup DevTools

**Background Script Debugging:**
- Go to `chrome://extensions/`
- Click "Inspect views: service worker" under the extension
- Console logs appear in the service worker DevTools

### Adding Features

Some ideas for enhancements:

- Filter events by date range
- Select specific events to export
- Export format options (JSON, Excel)
- Progress indicator for large exports
- Custom field selection
- Automatic deduplication option

## License

MIT License - Feel free to modify and use as needed

## Support

For issues or questions:
1. Check the Troubleshooting section above
2. Review the browser console for error messages
3. Make sure you're using the latest version

## Credits

Built with:
- Chrome Extension Manifest V3
- Luma API (unofficial)
- Vanilla JavaScript (no frameworks)

---

**Note**: This is an unofficial extension and is not affiliated with or endorsed by Luma.
