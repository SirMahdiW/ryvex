import { AlbumScreen, ArtistScreen, BrowseScreen, CategoriesScreen, CategoryScreen } from "../screens/DiscoveryScreens";
import { DownloadsScreen, FavoritesScreen } from "../screens/CollectionScreens";
import EqualizerScreen from "../screens/EqualizerScreen";
import LibraryScreen from "../screens/LibraryScreen";
import NowPlayingScreen from "../screens/NowPlayingScreen";
import { PlaylistScreen, PlaylistsScreen } from "../screens/PlaylistScreens";
import { PublicPlaylistScreen, PublicPlaylistsScreen } from "../screens/PublicPlaylistScreens";
import { MixerScreen, MixersScreen } from "../screens/MixScreens";
import LyricsScreen from "../screens/LyricsScreen";
import { NotificationsScreen, PremiumScreen } from "../screens/PremiumScreens";
import { ProfileScreen, SettingsScreen } from "../screens/AccountScreens";
import QueueScreen from "../screens/QueueScreen";
import SearchScreen from "../screens/SearchScreen";
import DesktopHome from "../screens/home/DesktopHome";
import WebHome from "../screens/home/WebHome";
import MobileHome from "./mobile/MobileHome";
import MobileSearch from "./mobile/MobileSearch";
import { usePlatform } from "../platform";
import type { AppData } from "../types";

/**
 * Route table. The three products share every data source and every action;
 * only the home and search surfaces have fully separate compositions, while
 * detail screens share a structure and adapt their header scale per platform.
 */
export default function ScreenRouter({ data }: { data: AppData }) {
  const platform = usePlatform();
  const mobile = platform === "mobile";

  switch (data.view) {
    case "home":
      if (platform === "mobile") return <MobileHome data={data} />;
      if (platform === "web") return <WebHome data={data} />;
      return <DesktopHome data={data} />;
    case "search":
      return mobile ? <MobileSearch data={data} /> : <SearchScreen data={data} />;
    case "browse":
      return <BrowseScreen data={data} mobile={mobile} />;
    case "library":
      return <LibraryScreen data={data} mobile={mobile} />;
    case "playlists":
      return <PlaylistsScreen data={data} mobile={mobile} />;
    case "playlist":
      return <PlaylistScreen data={data} mobile={mobile} />;
    case "publicPlaylists":
      return <PublicPlaylistsScreen mobile={mobile} />;
    case "publicPlaylist":
      return <PublicPlaylistScreen data={data} mobile={mobile} />;
    case "mixes":
      return <MixersScreen data={data} mobile={mobile} />;
    case "mixer":
      return <MixerScreen data={data} mobile={mobile} />;
    case "favorites":
      return <FavoritesScreen mobile={mobile} />;
    case "downloads":
      return <DownloadsScreen mobile={mobile} />;
    case "categories":
      return <CategoriesScreen data={data} mobile={mobile} />;
    case "category":
      return <CategoryScreen data={data} mobile={mobile} />;
    case "artist":
      return <ArtistScreen data={data} mobile={mobile} />;
    case "album":
      return <AlbumScreen mobile={mobile} />;
    case "profile":
      return <ProfileScreen mobile={mobile} />;
    case "settings":
      return <SettingsScreen />;
    case "equalizer":
      return <EqualizerScreen />;
    case "premium":
      return <PremiumScreen />;
    case "notifications":
      return <NotificationsScreen />;
    case "queue":
    case "history":
      return <QueueScreen />;
    case "nowplaying":
      return <NowPlayingScreen mobile={mobile} />;
    case "lyrics":
      return <LyricsScreen />;
    default:
      return <DesktopHome data={data} />;
  }
}
