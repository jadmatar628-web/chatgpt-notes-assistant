# Margin · Notes for ChatGPT, Claude and Gemini

Margin is a Chrome extension that keeps a notebook beside your conversation on ChatGPT, Claude or Gemini. Pick a code block from an answer, add your own explanation, and export both as a PDF. When you return to the conversation, Margin loads its notes automatically.

**Version 1.3.0** · Manifest V3 · Desktop Chrome 116+ · No build step or API key

## Side-by-side layout

Chrome reserves space for Margin beside the page. Drag the divider to change the panel width. If the browser overlays the page, Margin measures the available space and narrows the document while the panel is open. Click **×** at the top right to restore the page. Some fixed-position site elements may still extend beyond the document.

**This chat** follows the conversation URL. ChatGPT, Claude and Gemini use separate note keys even when IDs match. **Scratchpad** is shared across all three. New chats need their first message before a conversation ID is available.

## Quick reference

| Action | Control |
| --- | --- |
| Save individual ideas | **Cards** → **Pick** or **+ New card** |
| Collect passages in one document | **Long note** → **Pick** |
| Capture a whole message | Shift-click while picking |
| Save part of a sentence | Highlight it, then choose **Use selection** |
| Keep a note across chats | **Scratchpad** |
| Stop selecting | Esc or **Done** |
| Close Margin | **×** beside PDF |
| Reopen saved notes | Click the Margin toolbar icon |

The close button stops the picker and checks for unsaved edits. Chrome 141+ supports closing the panel directly. If an older version leaves it open, use Chrome’s own side panel close button.

## First installation

Choose **Code → Download ZIP** on GitHub and extract the archive somewhere permanent, or clone the repository. Open `chrome://extensions/`, enable **Developer mode**, choose **Load unpacked** and select the folder containing manifest.json. Pin Margin through the puzzle icon. Visit [ChatGPT](https://chatgpt.com), [Claude](https://claude.ai) or [Gemini](https://gemini.google.com), open a conversation, then click Margin's blue notebook icon.

## Update from a previous version

1. Use **Export all as PDF** (or **Export all notes** in 1.0) in the old version to keep a readable backup. Close the panel.
2. Extract the new ZIP and copy its contents into the **same folder** you loaded before. Replace the old files. Make sure manifest.json sits in the original location.
3. At `chrome://extensions/`, click the circular reload arrow on Margin. Approve the additional site permissions if prompted. Refresh your open chat tabs and reopen Margin.

Keep the existing extension installed. Uninstalling clears its storage. Loading a different folder can give Chrome a separate copy with separate storage. Earlier notes open in **Long note**. Saved passages are now editable **Cards**.

## Use the picker

1. Choose **This chat** for a specific conversation or **Scratchpad** for a workspace shared across tabs. A new chat needs its first message and a conversation URL before it has its own notes.
2. Choose **Cards** for multiple editable notes or **Long note** for one continuous document. Both are saved independently.
3. Click the pointer icon marked **Pick**. Wait until the button says **Done**. Move over a message to see the blue frame. Click a paragraph, heading, list item, code block or table. Hold Shift and click to capture a whole message. Keep clicking to collect more.
4. Press **Esc** or click **Done** to resume browsing. Switching tabs, conversations or modes also stops the picker.

If hovering misses a block, exit Pick, highlight text normally in the conversation and click **Use selection**. Margin saves the selection to the current mode. If no blue label appears, verify that the sidebar shows version 1.3.0, check site access for the current site, reload the extension and refresh the ChatGPT page.

The picker copies text. It does not take screenshots, download images or preserve complex formatting. The blue frame shows the block that will be captured. If a block is difficult to isolate, select text normally and right-click **Save to Margin**. This always creates a card for the source chat, or the Scratchpad when there is no chat ID.

Use **+ New card** to write a separate thought. Edit any card directly. **Append to long note** copies its current text once and keeps the original card. Changes to either copy are independent. Typing in **Long note** saves automatically.

## PDF export

**PDF** downloads the current workspace's long note and cards together. **Export all as PDF** includes all nonempty chats and the Scratchpad. Each workspace starts on a fresh A4 page. Cards appear newest first in the panel and oldest first in the PDF. Long lines wrap. Lines with characters outside the supported Latin font range, including Arabic, are drawn as high-resolution images so they may be less searchable. The PDF is a readable copy. There is no automatic import.

## Storage and permissions

Margin stores notes in the local Chrome profile. They remain after you sign out of a supported site or delete a conversation. Anyone using this browser profile can read exported or saved notes. Export regularly. Avoid editing the same note in two windows at once, since the last edit wins.

The extension uses storage, sidePanel and contextMenus. Host access is limited to chatgpt.com, claude.ai and gemini.google.com for the active tab's address and title and the user-triggered picker. The scripting permission also runs layout.js to check the available width while the panel is open. It loads the picker when you choose Pick or reads selected text when you choose Use selection. Its highlight overlay and interaction handlers are removed when picking stops. Margin makes no external network requests. If Chrome denies access, check Margin's site access on chatgpt.com and refresh the tab.

## Development

Edit the source directly, reload Margin at `chrome://extensions/`, then refresh the chat tab. To check your changes, save a card in one chat, open another chat, and confirm the card only appears in the first. Close Margin while picking, verify the highlight disappears, then reopen the panel and export a PDF.

## Source files

- panel.html and panel.css control the layout and theme.
- panel.js manages notes, autosave, exports and the picker connection.
- picker.js handles highlighting and selecting visible text in the page.
- background.js handles the toolbar and right-click command.
- notes.js groups notes by chat. pdf.js creates the PDF locally.

Margin is an independent project unaffiliated with OpenAI.
