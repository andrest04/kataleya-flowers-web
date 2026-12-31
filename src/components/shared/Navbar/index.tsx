"use client";

import { Menu, Search, X } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import type { PointerEvent } from "react";

import { defaultWhatsappHref, type SiteSettings, visibleAnnouncement } from "@/lib/siteSettings";

import AnnouncementBar from "./AnnouncementBar";
import DesktopActions from "./DesktopActions";
import DesktopNav from "./DesktopNav";
import { useNavbar } from "./useNavbar";

const CatalogMenu = dynamic(() => import("./CatalogMenu"), { ssr: false });
const SearchOverlay = dynamic(() => import("./SearchOverlay"), { ssr: false });
const MobileDrawer = dynamic(() => import("./MobileDrawer"), { ssr: false });

function prefetchDesktopOverlays() {
  void import("./CatalogMenu");
  void import("./SearchOverlay");
}

function prefetchMobileDrawer() {
  void import("./MobileDrawer");
}

function prefetchForPointer(event: PointerEvent<HTMLElement>) {
  if (event.pointerType === "mouse") prefetchDesktopOverlays();
}

interface NavbarProps {
  settings: SiteSettings;
}

export default function Navbar({ settings }: NavbarProps) {
  const {
    isDrawerOpen,
    hasDrawerOpened,
    setIsDrawerOpen,
    isHeaderHidden,
    isSearchOpen,
    openSearch,
    closeSearch,
    searchQuery,
    setSearchQuery,
    searchResults,
    suggestions,
    searchInputRef,
    desktopSearchRef,
    searchTriggerRef,
    clearSearch,
    isCatalogMenuOpen,
    catalogMenuCategories,
    catalogMenuRef,
    catalogTriggerRef,
    shouldFocusCatalogMenu,
    openCatalogMenu,
    toggleCatalogMenu,
    handleCatalogMenuBlur,
    scheduleCloseCatalogMenu,
    cancelCloseCatalogMenu,
    closeCatalogMenu,
    openDrawer,
    handleNavigate,
    handleSearchSubmit,
    handleResultClick,
  } = useNavbar();

  const announcement = visibleAnnouncement(settings);
  const whatsappHref = defaultWhatsappHref(settings);
  return (
    <>
      <div
        data-announcement={announcement ? "" : undefined}
        className="sticky top-0 z-[90] h-(--navbar-height) pointer-events-none [overflow-anchor:none]"
      >
        <header
          className={`h-(--navbar-height) transition-transform duration-300 ease-out motion-reduce:transition-none ${
            isHeaderHidden ? "pointer-events-none -translate-y-full" : "pointer-events-auto translate-y-0"
          }`}
        >
          <AnnouncementBar
            announcement={announcement}
            phone={settings.phone}
            whatsappDefault={settings.messages.whatsappDefault}
          />

          <div
            onPointerEnter={prefetchForPointer}
            onFocus={prefetchDesktopOverlays}
            className={`h-14 sm:h-16 border-b border-(--color-primary) ${
              isSearchOpen ? "bg-(--color-overlay)" : "bg-(--color-cream)"
            } ${
              isSearchOpen || isCatalogMenuOpen ? "overflow-visible" : "overflow-hidden"
            }`}
          >
          <nav
            aria-label="Navegación principal"
            className="flex h-14 w-full items-center sm:h-16"
          >
            <div
              className={`grid w-full grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 sm:gap-4 sm:px-6 lg:px-10 ${
                isSearchOpen ? "md:hidden" : ""
              }`}
            >
              <div className="flex items-center justify-start">
                <button
                  type="button"
                  className="flex size-[44px] shrink-0 cursor-pointer items-center justify-center text-(--color-primary) transition-opacity hover:opacity-70 md:hidden"
                  aria-label={isDrawerOpen ? "Cerrar menú" : "Abrir menú"}
                  aria-expanded={isDrawerOpen}
                  aria-controls={hasDrawerOpened && isDrawerOpen ? "nav-drawer" : undefined}
                  onPointerEnter={prefetchMobileDrawer}
                  onFocus={prefetchMobileDrawer}
                  onClick={() => (isDrawerOpen ? setIsDrawerOpen(false) : openDrawer())}
                >
                  {isDrawerOpen ? (
                    <X className="h-6 w-6" aria-hidden="true" strokeWidth={2} />
                  ) : (
                    <Menu className="h-6 w-6" aria-hidden="true" strokeWidth={2} />
                  )}
                </button>

                <DesktopNav
                  handleNavigate={handleNavigate}
                  isCatalogMenuOpen={isCatalogMenuOpen}
                  catalogTriggerRef={catalogTriggerRef}
                  openCatalogMenu={openCatalogMenu}
                  toggleCatalogMenu={toggleCatalogMenu}
                  handleCatalogMenuBlur={handleCatalogMenuBlur}
                  scheduleCloseCatalogMenu={scheduleCloseCatalogMenu}
                  closeCatalogMenu={closeCatalogMenu}
                />
              </div>

              <Link
                href="/"
                className="hit-area max-w-full truncate py-1 font-heading text-[length:min(1.25rem,calc((100vw_-_3rem_-_88px)/11))] font-bold whitespace-nowrap uppercase tracking-[0.06em] leading-none sm:text-[1.75rem] sm:tracking-[0.1em] text-(--color-primary)"
              >
                {settings.name}
              </Link>

              <div className="flex items-center justify-end">
                <Link
                  href="/buscar"
                  className="flex size-[44px] shrink-0 items-center justify-center text-(--color-primary) transition-opacity hover:opacity-70 md:hidden"
                  aria-label="Buscar"
                >
                  <Search className="h-5 w-5" aria-hidden="true" strokeWidth={2} />
                </Link>

                <DesktopActions
                  whatsappHref={whatsappHref}
                  openSearch={openSearch}
                  searchTriggerRef={searchTriggerRef}
                />
              </div>
            </div>

            {isSearchOpen && (
              <SearchOverlay
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                handleSearchSubmit={handleSearchSubmit}
                searchResults={searchResults}
                suggestions={suggestions}
                handleResultClick={handleResultClick}
                desktopSearchRef={desktopSearchRef}
                closeSearch={closeSearch}
              />
            )}

            {isCatalogMenuOpen && (
              <CatalogMenu
                categories={catalogMenuCategories}
                catalogMenuRef={catalogMenuRef}
                shouldFocusOnOpen={shouldFocusCatalogMenu}
                onBlur={handleCatalogMenuBlur}
                onMouseEnter={cancelCloseCatalogMenu}
                onMouseLeave={scheduleCloseCatalogMenu}
                onNavigate={closeCatalogMenu}
              />
            )}
          </nav>
        </div>
      </header>
    </div>

      {(isSearchOpen || isCatalogMenuOpen) && (
        <div
          className="fixed inset-0 z-[85] hidden md:block"
          style={{
            backgroundColor: "color-mix(in srgb, var(--color-dark) 55%, transparent)",
          }}
          onClick={isCatalogMenuOpen ? closeCatalogMenu : closeSearch}
          aria-hidden="true"
        />
      )}

      {hasDrawerOpened && (
        <MobileDrawer
          brandName={settings.name}
          whatsappHref={whatsappHref}
          isDrawerOpen={isDrawerOpen}
          onClose={() => setIsDrawerOpen(false)}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          handleSearchSubmit={handleSearchSubmit}
          searchResults={searchResults}
          handleResultClick={handleResultClick}
          handleNavigate={handleNavigate}
          searchInputRef={searchInputRef}
          clearSearch={clearSearch}
        />
      )}
    </>
  );
}
