import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Trash2 } from 'lucide-react-native';
import { useAppearance } from '../../context/AppearanceContext';
import { radius } from '../../theme';

const SWIPE_ACTION_WIDTH = 72;

interface SwipeToDeleteProps {
    readonly children: React.ReactNode;
    readonly disabled: boolean;
    readonly accessibilityLabel: string;
    readonly onDelete: () => void;
}

export function SwipeToDelete({ children, disabled, accessibilityLabel, onDelete }: SwipeToDeleteProps) {
    const { colors } = useAppearance();
    const translateX = useRef(new Animated.Value(0)).current;
    const [isOpen, setIsOpen] = useState(false);
    const closeSwipe = useCallback(() => {
        setIsOpen(false);
        Animated.spring(translateX, {
            toValue: 0,
            useNativeDriver: Platform.OS !== 'web',
        }).start();
    }, [translateX]);
    const settleSwipe = useCallback((gestureState: { dx: number; vx: number }) => {
        let shouldOpen = isOpen;
        if (gestureState.dx < -SWIPE_ACTION_WIDTH / 2 || gestureState.vx < -0.5) {
            shouldOpen = true;
        } else if (gestureState.dx > SWIPE_ACTION_WIDTH / 2 || gestureState.vx > 0.5) {
            shouldOpen = false;
        }
        setIsOpen(shouldOpen);
        Animated.spring(translateX, {
            toValue: shouldOpen ? -SWIPE_ACTION_WIDTH : 0,
            useNativeDriver: Platform.OS !== 'web',
        }).start();
    }, [isOpen, translateX]);
    const panResponder = useMemo(() => PanResponder.create({
        onMoveShouldSetPanResponder: (_event, gestureState) => (
            !disabled
            && Math.abs(gestureState.dx) > Math.abs(gestureState.dy)
            && (gestureState.dx < -8 || (isOpen && gestureState.dx > 8))
        ),
        onPanResponderMove: (_event, gestureState) => {
            const startOffset = isOpen ? -SWIPE_ACTION_WIDTH : 0;
            translateX.setValue(Math.max(
                -SWIPE_ACTION_WIDTH,
                Math.min(0, startOffset + gestureState.dx),
            ));
        },
        onPanResponderTerminationRequest: () => false,
        onPanResponderRelease: (_event, gestureState) => settleSwipe(gestureState),
        onPanResponderTerminate: (_event, gestureState) => settleSwipe(gestureState),
    }), [disabled, isOpen, settleSwipe, translateX]);

    const deleteFromCard = () => {
        closeSwipe();
        onDelete();
    };

    return (
        <View style={styles.swipeContainer}>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={accessibilityLabel}
                disabled={disabled}
                onPress={deleteFromCard}
                style={[styles.swipeDeleteAction, { backgroundColor: colors.dangerSoft }]}
            >
                <Trash2 size={22} color={colors.danger} />
            </Pressable>
            <Animated.View
                {...panResponder.panHandlers}
                style={[styles.swipeForeground, { transform: [{ translateX }] }]}
            >
                <Pressable onPress={isOpen ? closeSwipe : undefined}>
                    {children}
                </Pressable>
            </Animated.View>
        </View>
    );
}

const styles = StyleSheet.create({
    swipeContainer: { overflow: 'hidden', borderRadius: radius.lg },
    swipeDeleteAction: {
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        width: SWIPE_ACTION_WIDTH,
        alignItems: 'center',
        justifyContent: 'center',
    },
    swipeForeground: { zIndex: 1 },
});