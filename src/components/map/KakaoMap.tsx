'use client';

import React, { useEffect, useRef, useState } from 'react';
import { loadKakaoMap } from '@/lib/kakao';
import { Popup } from '@/types/popup';
import { getPopupPinHtml } from './PopupPin';
import { IMPRESSION_DWELL_MS, trackImpression } from '@/lib/track';

declare global {
  interface Window {
    kakao: any;
  }
}

// CustomOverlay zIndex: 하이라이트 > 스폰서(진행 중/예정) > 일반 (STEP M-4)
function overlayZIndex(popup: Popup, isHighlighted: boolean): number {
  if (isHighlighted) return 50;
  if (popup.isSponsored && popup.status !== 'ended') return 10;
  return 1;
}

interface KakaoMapProps {
  popups: Popup[];
  onSelectPopup?: (popup: Popup) => void;
  highlightedPopupId?: string | null;
  mapCenter?: { lat: number; lng: number };
  onMapMoved?: (lat: number, lng: number) => void;
}

export function KakaoMap({ popups, onSelectPopup, highlightedPopupId, mapCenter, onMapMoved }: KakaoMapProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<any>(null);
  const mapInstanceRef = useRef<any>(null);
  const overlaysRef = useRef<Array<{ id: string; overlay: any; popup: Popup }>>([]);
  const impressionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 노출수 집계 (STEP M-9): 지도가 1초 동안 멈춰 있을 때, 화면 안에 있는 핀을 "지도 노출"로 센다.
  // 지도를 끌거나 확대하는 동안(idle 이벤트가 계속 초기화)은 세지 않고, 같은 방문의 중복은 trackImpression이 막는다.
  const scheduleMapImpressions = () => {
    if (impressionTimerRef.current) clearTimeout(impressionTimerRef.current);
    impressionTimerRef.current = setTimeout(() => {
      const instance = mapInstanceRef.current;
      if (!instance || !window.kakao) return;
      const bounds = instance.getBounds();
      overlaysRef.current.forEach(({ popup }) => {
        if (bounds.contain(new window.kakao.maps.LatLng(popup.lat, popup.lng))) {
          trackImpression(popup.id, 'map');
        }
      });
    }, IMPRESSION_DWELL_MS);
  };

  useEffect(() => {
    return () => {
      if (impressionTimerRef.current) clearTimeout(impressionTimerRef.current);
    };
  }, []);

  useEffect(() => {
    let observer: ResizeObserver | null = null;

    async function init() {
      try {
        await loadKakaoMap();
        
        if (!mapRef.current) return;

        observer = new ResizeObserver((entries) => {
          for (let entry of entries) {
            const { width, height } = entry.contentRect;
            
            if (width === 0 || height === 0) continue;

            if (mapInstanceRef.current) {
              mapInstanceRef.current.relayout();
              continue;
            }

            console.log(`지도 생성 완료, 컨테이너 크기: ${width}x${height}`);
            
            const options = {
              center: new window.kakao.maps.LatLng(mapCenter?.lat || 37.544, mapCenter?.lng || 127.055), // 기본 성수동 중심
              level: 5,
            };
            
            const newMap = new window.kakao.maps.Map(mapRef.current, options);
            
            window.kakao.maps.event.addListener(newMap, 'dragend', () => {
              if (onMapMoved) {
                const center = newMap.getCenter();
                onMapMoved(center.getLat(), center.getLng());
              }
            });

            // 지도 이동/확대가 끝나(idle) 1초가 지나면 화면 안 핀을 노출로 집계
            window.kakao.maps.event.addListener(newMap, 'idle', scheduleMapImpressions);

            mapInstanceRef.current = newMap;
            setMap(newMap);
          }
        });

        observer.observe(mapRef.current);
      } catch (err) {
        console.error('Failed to load Kakao map', err);
      }
    }

    init();

    return () => {
      if (observer) {
        observer.disconnect();
      }
    };
  }, []);

  useEffect(() => {
    if (!map || !window.kakao) return;

    overlaysRef.current.forEach(item => item.overlay.setMap(null));
    overlaysRef.current = [];

    popups.forEach(popup => {
      const isHighlighted = popup.id === highlightedPopupId;
      const position = new window.kakao.maps.LatLng(popup.lat, popup.lng);
      
      const contentWrapper = document.createElement('div');
      contentWrapper.innerHTML = getPopupPinHtml(popup, isHighlighted);
      if (onSelectPopup) {
        contentWrapper.addEventListener('click', () => {
          onSelectPopup(popup);
        });
      }

      const customOverlay = new window.kakao.maps.CustomOverlay({
        position,
        content: contentWrapper,
        yAnchor: 1,
        clickable: true,
        zIndex: overlayZIndex(popup, isHighlighted),
      });

      customOverlay.setMap(map);
      overlaysRef.current.push({ id: popup.id, overlay: customOverlay, popup });
    });

    // 새 목록이 그려졌을 때(첫 로드·검색·필터)도 같은 기준으로 집계
    scheduleMapImpressions();
  }, [map, popups]);

  useEffect(() => {
    if (!map || !window.kakao || overlaysRef.current.length === 0) return;

    overlaysRef.current.forEach(({ id, overlay, popup }) => {
      const isHighlighted = id === highlightedPopupId;
      const contentWrapper = document.createElement('div');
      contentWrapper.innerHTML = getPopupPinHtml(popup, isHighlighted);
      if (onSelectPopup) {
        contentWrapper.addEventListener('click', () => {
          onSelectPopup(popup);
        });
      }
      overlay.setContent(contentWrapper);
      overlay.setZIndex(overlayZIndex(popup, isHighlighted));
    });

    const highlightedItem = overlaysRef.current.find(item => item.id === highlightedPopupId);
    if (highlightedItem && map) {
      const position = new window.kakao.maps.LatLng(highlightedItem.popup.lat, highlightedItem.popup.lng);
      map.panTo(position);
    }
  }, [highlightedPopupId, map]);

  useEffect(() => {
    if (map && mapCenter) {
      const position = new window.kakao.maps.LatLng(mapCenter.lat, mapCenter.lng);
      map.panTo(position);
    }
  }, [mapCenter, map]);

  return (
    <div ref={mapRef} className="w-full h-full" style={{ width: '100%', height: '100%' }} />
  );
}
