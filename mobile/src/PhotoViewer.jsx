import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { FIT_PHOTO, MAX_PHOTO_ZOOM, constrainPhoto, fitPhoto, photoSwipeStep, zoomPhotoAt } from './galleryViewport';

/**
 * @param {{visible: boolean, urls: string[], selected: number, failed: boolean,
 * onSelect: (index: number) => void, onClose: () => void, onError: () => void, onRetry: () => void}} props
 */
export function PhotoViewer({ visible, urls, selected, failed, onSelect, onClose, onError, onRetry }) {
  return <Modal visible={visible} animationType="fade" onRequestClose={onClose}>
    <SafeAreaView style={styles.viewer} accessibilityViewIsModal>
      <StatusBar style="light" />
      {visible && <ViewerPage key={selected} url={urls[selected] || ''} selected={selected} urls={urls}
        failed={failed} onSelect={onSelect} onClose={onClose} onError={onError} onRetry={onRetry} />}
    </SafeAreaView>
  </Modal>;
}

/**
 * @param {{url: string, urls: string[], selected: number, failed: boolean,
 * onSelect: (index: number) => void, onClose: () => void, onError: () => void, onRetry: () => void}} props
 */
function ViewerPage({ url, urls, selected, failed, onSelect, onClose, onError, onRetry }) {
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });
  const [zoomed, setZoomed] = useState(false);
  const zoomedRef = useRef(false);
  const transform = useRef(FIT_PHOTO);
  const [values] = useState(() => ({
    x: new Animated.Value(0), y: new Animated.Value(0), scale: new Animated.Value(1),
  }));
  const gesture = useRef({
    startX: 0, startY: 0, base: FIT_PHOTO, distance: 0,
    pinchCenter: { x: 0, y: 0 }, hadPinch: false, tapPoint: { x: 0, y: 0 },
  });
  const lastTap = useRef({ time: 0, x: 0, y: 0 });
  const fitted = useMemo(() => fitPhoto(viewport, imageSize), [viewport, imageSize]);

  const apply = useCallback((/** @type {import('./galleryViewport').PhotoTransform} */ next) => {
    transform.current = next;
    values.x.setValue(next.x);
    values.y.setValue(next.y);
    values.scale.setValue(next.scale);
    const isZoomed = next.scale > 1.01;
    if (zoomedRef.current !== isZoomed) {
      zoomedRef.current = isZoomed;
      setZoomed(isZoomed);
    }
  }, [values]);

  useEffect(() => { apply(FIT_PHOTO); }, [apply, viewport, fitted]);

  const responder = {
    onStartShouldSetResponder: () => true,
    onResponderGrant: (/** @type {import('react-native').GestureResponderEvent} */ event) => {
      const touch = event.nativeEvent.touches[0] || event.nativeEvent;
      gesture.current = {
        startX: touch.pageX, startY: touch.pageY, base: transform.current, distance: 0,
        pinchCenter: { x: 0, y: 0 }, hadPinch: false,
        tapPoint: { x: touch.locationX, y: touch.locationY },
      };
    },
    onResponderMove: (/** @type {import('react-native').GestureResponderEvent} */ event) => {
      const touches = event.nativeEvent.touches;
      const g = gesture.current;
      if (touches.length >= 2) {
        const [a, b] = touches;
        const distance = Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
        const center = { x: (a.locationX + b.locationX) / 2, y: (a.locationY + b.locationY) / 2 };
        if (!distance) return;
        if (!g.distance) {
          g.distance = distance;
          g.pinchCenter = center;
          g.base = transform.current;
          g.hadPinch = true;
          return;
        }
        apply(zoomPhotoAt(g.base, g.base.scale * distance / g.distance, g.pinchCenter, center, viewport, fitted));
      } else if (touches.length === 1) {
        const touch = touches[0];
        if (g.distance) {
          g.distance = 0;
          g.startX = touch.pageX;
          g.startY = touch.pageY;
          g.base = transform.current;
        } else if (g.base.scale > 1) {
          apply(constrainPhoto({
            scale: g.base.scale,
            x: g.base.x + touch.pageX - g.startX,
            y: g.base.y + touch.pageY - g.startY,
          }, viewport, fitted));
        }
      }
    },
    onResponderRelease: (/** @type {import('react-native').GestureResponderEvent} */ event) => {
      const g = gesture.current;
      if (g.hadPinch) {
        lastTap.current.time = 0;
        return;
      }
      const touch = event.nativeEvent.changedTouches[0] || event.nativeEvent;
      const dx = touch.pageX - g.startX;
      const dy = touch.pageY - g.startY;
      const step = transform.current.scale <= 1.01 ? photoSwipeStep(dx, dy) : 0;
      if (step && selected + step >= 0 && selected + step < urls.length) {
        lastTap.current.time = 0;
        onSelect(selected + step);
      } else if (Math.hypot(dx, dy) < 10) {
        const now = Date.now();
        const previous = lastTap.current;
        if (now - previous.time < 300 && Math.hypot(g.startX - previous.x, g.startY - previous.y) < 32) {
          apply(transform.current.scale > 1.01 ? FIT_PHOTO :
            zoomPhotoAt(transform.current, 2.5, g.tapPoint, g.tapPoint, viewport, fitted));
          lastTap.current.time = 0;
        } else {
          lastTap.current = { time: now, x: g.startX, y: g.startY };
        }
      } else {
        lastTap.current.time = 0;
      }
    },
    onResponderTerminate: () => { lastTap.current.time = 0; },
  };

  function toggleZoom() {
    if (zoomedRef.current) apply(FIT_PHOTO);
    else {
      const center = { x: viewport.width / 2, y: viewport.height / 2 };
      apply(zoomPhotoAt(transform.current, MAX_PHOTO_ZOOM / 2, center, center, viewport, fitted));
    }
  }

  return <>
    <View style={styles.header}>
      <Text accessibilityLiveRegion="polite" style={styles.title}>Photo {selected + 1} of {urls.length}</Text>
      <ViewerButton title="Close" onPress={onClose} />
    </View>
    <View style={styles.imageArea} {...(failed ? {} : responder)}
      accessible={!failed} accessibilityRole={failed ? undefined : 'image'} accessibilityLabel={'Listing photo ' + (selected + 1) + ' of ' + urls.length}
      onLayout={event => {
        const { width, height } = event.nativeEvent.layout;
        setViewport(previous => previous.width === width && previous.height === height ? previous : { width, height });
      }}>
      {failed ? <View style={styles.failure}>
        <Text style={styles.title}>Photo unavailable</Text>
        <ViewerButton title="Retry photos" onPress={onRetry} />
      </View> : <Animated.View pointerEvents="none" style={[
        fitted, { transform: [{ translateX: values.x }, { translateY: values.y }, { scale: values.scale }] },
      ]}>
        <Image source={{ uri: url, cache: 'reload' }} resizeMode="contain" style={styles.image}
          accessible={false} onError={onError} onLoad={event => {
            const { width, height } = event.nativeEvent.source;
            if (width > 0 && height > 0) setImageSize({ width, height });
          }} />
      </Animated.View>}
    </View>
    <View style={styles.footer}>
      {urls.length > 1 && <View style={styles.dots}>
        {urls.map((photo, index) => <Pressable key={photo} accessibilityRole="button"
          accessibilityLabel={'Photo ' + (index + 1) + ' of ' + urls.length}
          accessibilityState={{ selected: selected === index }} onPress={() => onSelect(index)}
          style={styles.dotTarget}>
          <View style={[styles.dot, selected === index && styles.activeDot]} />
        </Pressable>)}
      </View>}
      <View style={styles.actions}>
        {urls.length > 1 && <ViewerButton title="Previous" disabled={selected === 0} onPress={() => onSelect(selected - 1)} />}
        <ViewerButton title={zoomed ? 'Reset zoom' : 'Zoom in'} disabled={failed} onPress={toggleZoom} />
        {urls.length > 1 && <ViewerButton title="Next" disabled={selected === urls.length - 1}
          onPress={() => onSelect(selected + 1)} />}
      </View>
    </View>
  </>;
}

/** @param {{title: string, onPress: () => void, disabled?: boolean}} props */
function ViewerButton({ title, onPress, disabled = false }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled}
    onPress={onPress} style={({ pressed }) => [styles.button, disabled && styles.disabled, pressed && styles.pressed]}>
    <Text style={styles.buttonText}>{title}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  viewer: { flex: 1, backgroundColor: '#0b1510' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8,
    paddingHorizontal: 16, paddingVertical: 8, backgroundColor: '#154b35' },
  title: { color: '#fff', fontSize: 16, fontWeight: '700' },
  imageArea: { flex: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', height: '100%' },
  failure: { alignItems: 'center', gap: 12 },
  footer: { paddingHorizontal: 12, paddingBottom: 8, backgroundColor: '#10251d', gap: 4 },
  dots: { flexDirection: 'row', justifyContent: 'center' },
  dotTarget: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#82958a' },
  activeDot: { width: 11, height: 11, borderRadius: 6, backgroundColor: '#ffd21f' },
  actions: { flexDirection: 'row', justifyContent: 'space-evenly', flexWrap: 'wrap', gap: 6 },
  button: { minHeight: 44, minWidth: 64, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 22,
    borderWidth: 1, borderColor: '#769083', backgroundColor: '#214333', alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  disabled: { opacity: 0.45 },
  pressed: { backgroundColor: '#35614a' },
});
