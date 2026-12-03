## MODIFIED Requirements

### Requirement: Close a web window from its tab

Each web tab SHALL have a close button whose name and tooltip say that it closes the page's browser tab. Closing it
SHALL remove the web tab at once. When the page is the only tab in its browser window, the window SHALL close. When the
window holds other tabs, only the tab showing the page's title SHALL close; the window SHALL stay open with the other
tabs and SHALL no longer belong to the sesh. When sesh cannot find that tab, or cannot read the window's tabs, it SHALL
close nothing, take the window out of the sesh, and show a notice that the window was left open because it may hold
other tabs. Where the system does not let sesh close other apps' windows, the tab SHALL be removed and the window left
as it is.

#### Scenario: Close a page

- **GIVEN** a sesh owns a Miro window and a Notion window, and the Miro window holds only the Miro page
- **WHEN** the user clicks the close button on the Miro tab, which says it closes the page's tab
- **THEN** the Miro browser window closes
- **AND** the tab bar shows only the Notion tab

#### Scenario: Close a page whose window holds the user's tabs

- **GIVEN** a sesh owns a Miro window, and the user opened two more tabs in it
- **WHEN** the user clicks the close button on the Miro tab
- **THEN** only the Miro browser tab closes
- **AND** the window stays open with the user's two tabs
- **AND** the sesh no longer lists the window, and switching seshes no longer moves it

#### Scenario: The page's tab cannot be found

- **GIVEN** a sesh owns a Miro window that holds other tabs, and none of its tabs shows the title the Miro tab shows
- **WHEN** the user clicks the close button on the Miro tab
- **THEN** no browser tab or window closes
- **AND** the Miro tab leaves the tab bar
- **AND** a notice says the window was left open because it may hold other tabs
