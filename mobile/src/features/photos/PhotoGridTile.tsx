import React from 'react';
import { Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Check, Circle, Heart } from 'lucide-react-native';
import { useAppearance } from '../../context/AppearanceContext';
import { radius } from '../../theme';
import { FamilyPhoto } from '../../types';
import { PhotoImage } from './PhotoImage';

interface PhotoGridTileProps {
    readonly photo: FamilyPhoto;
    readonly size: number;
    readonly onOpen: () => void;
    readonly onLike: () => void;
    readonly likeDisabled: boolean;
}

interface PhotoLikeButtonProps {
    readonly liked: boolean;
    readonly disabled?: boolean;
    readonly onPress: () => void;
    readonly style?: StyleProp<ViewStyle>;
}

interface FamilyPhotoGridTileProps {
    readonly photo: FamilyPhoto;
    readonly size: number;
    readonly selectionMode: boolean;
    readonly selected: boolean;
    readonly onOpen: () => void;
    readonly onToggleSelection: () => void;
}

/** Une vignette ouvre le détail; le bouton cœur garde une action indépendante. */
export function SeniorPhotoGridTile({ photo, size, onOpen, onLike, likeDisabled }: PhotoGridTileProps) {
    const label = photo.caption || `Photo envoyée par ${photo.senderName}`;

    return (
        <View style={[styles.tile, { width: size, height: size }]}>
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Ouvrir ${label}`}
                onPress={onOpen}
                style={StyleSheet.absoluteFill}
            >
                <PhotoImage photoId={photo.id} label={label} height={size} />
            </Pressable>
            <PhotoLikeButton
                liked={Boolean(photo.likedAt)}
                disabled={likeDisabled}
                onPress={onLike}
                style={styles.tileLikeButton}
            />
        </View>
    );
}

/** En mode sélection, toucher la vignette coche la photo au lieu de l'ouvrir. */
export function FamilyPhotoGridTile({ photo, size, selectionMode, selected, onOpen, onToggleSelection }: FamilyPhotoGridTileProps) {
    const { colors } = useAppearance();
    const label = photo.caption || `Photo envoyée par ${photo.senderName}`;

    return (
        <Pressable
            accessibilityRole={selectionMode ? 'checkbox' : 'button'}
            accessibilityLabel={selectionMode ? `Sélectionner ${label}` : `Ouvrir ${label}`}
            accessibilityState={selectionMode ? { checked: selected } : undefined}
            onPress={selectionMode ? onToggleSelection : onOpen}
            style={[styles.tile, styles.familyTile, { width: size, height: size, borderColor: selected ? colors.primary : 'transparent' }]}
        >
            <PhotoImage photoId={photo.id} label={label} height={size} />
            {selectionMode && (
                <View style={[styles.selectionMark, { backgroundColor: selected ? colors.primary : 'rgba(255, 255, 255, 0.94)' }]}>
                    {selected ? <Check size={17} color={colors.white} /> : <Circle size={18} color={colors.inkSoft} />}
                </View>
            )}
        </Pressable>
    );
}

export function PhotoLikeButton({ liked, disabled, onPress, style }: PhotoLikeButtonProps) {
    const { colors } = useAppearance();

    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={liked ? 'Retirer mon cœur' : 'Aimer cette photo'}
            accessibilityState={{ selected: liked, disabled }}
            disabled={disabled}
            hitSlop={6}
            onPress={onPress}
            style={({ pressed }) => [styles.likeButton, style, pressed && styles.pressed, disabled && styles.disabled]}
        >
            <Heart size={23} color={colors.accentRose} fill={liked ? colors.accentRose : 'transparent'} strokeWidth={2.5} />
        </Pressable>
    );
}

const styles = StyleSheet.create({
    tile: { position: 'relative', overflow: 'hidden', borderRadius: radius.md },
    familyTile: { borderRadius: radius.sm, borderWidth: 2 },
    selectionMark: { position: 'absolute', top: 8, right: 8, width: 28, height: 28, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
    likeButton: {
        width: 48,
        height: 48,
        borderRadius: radius.pill,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(255, 255, 255, 0.94)',
    },
    tileLikeButton: { position: 'absolute', top: 6, right: 6 },
    pressed: { opacity: 0.75, transform: [{ scale: 0.94 }] },
    disabled: { opacity: 0.55 },
});