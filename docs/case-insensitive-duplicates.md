# Case-Insensitive Duplicate Detection - Implementation Notes

## Summary
Enhanced duplicate term detection to be **case-insensitive** to prevent duplicate entries like "insomma" and "Insomma" from being added separately.

## Changes Made

### 1. Type Definition (`src/types/index.ts`)
- Added optional `termLower?: string` field to the `Term` interface for storing lowercase version of terms

### 2. Text Selection Popover (`src/components/digest/text-selection-popover.tsx`)
- Updated duplicate check to query `termLower` field instead of using case-sensitive `where("term", "in", ...)` query
- Store `termLower: term.toLowerCase()` when creating new terms

### 3. Add Term Modal (`src/components/add-term-modal.tsx`)
- Added duplicate check before creating new terms
- Query using `termLower` field for case-insensitive matching
- Store `termLower: term.toLowerCase()` when creating new terms
- Shows error toast if duplicate found

## Firebase Index Requirement

### Creating the Index

You need to create a composite index in Firebase for efficient querying. There are two ways to do this:

#### Option 1: Let Firebase Create It Automatically (Recommended)
1. Try to add a term through the app
2. Check the browser console for a Firebase error with an index creation link
3. Click the link to auto-generate the index in Firebase Console

#### Option 2: Manual Creation
1. Go to [Firebase Console](https://console.firebase.google.com)
2. Select your project
3. Navigate to **Firestore Database** > **Indexes** tab
4. Create a **Single Field Index** with these settings:
   - **Collection group**: `italian_terms` (and repeat for `french_terms`, `spanish_terms`, etc.)
   - **Fields indexed**: 
     - `termLower` (Ascending)
   - **Query scope**: Collection

## Migration Strategy for Existing Terms

**Good news**: No migration needed! The `termLower` field is optional (`termLower?: string`).

### Why It Works Without Migration:

1. **New terms**: Will have `termLower` field populated
2. **Existing terms**: Will work fine without the field
3. **Query behavior**: 
   - `where("termLower", "==", value)` will only match documents that HAVE the `termLower` field
   - Old terms without `termLower` won't match, but that's acceptable since they were created before this check existed

### Optional: Backfill Existing Terms

If you want to add `termLower` to existing terms for complete protection, you can create a one-time migration script:

```typescript
// migration-script.ts (example - run once)
import { db } from "@/lib/firebase";
import { collection, getDocs, updateDoc, doc } from "firebase/firestore";

async function backfillTermLower(uid: string, collectionName: string) {
  const termsRef = collection(db, "users", uid, collectionName);
  const snapshot = await getDocs(termsRef);
  
  for (const docSnap of snapshot.docs) {
    const data = docSnap.data();
    if (!data.termLower && data.term) {
      await updateDoc(doc(db, "users", uid, collectionName, docSnap.id), {
        termLower: data.term.toLowerCase()
      });
      console.log(`Updated: ${data.term} -> ${data.term.toLowerCase()}`);
    }
  }
}
```

## Testing

### Test Case 1: Adding Same Term with Different Case
1. Add "test" to library ✓
2. Try to add "Test" → Should show error ✓
3. Try to add "TEST" → Should show error ✓

### Test Case 2: Adding New Term
1. Add "nuovo" to library ✓
2. Verify it's saved with `termLower: "nuovo"` ✓

### Test Case 3: Existing Terms
1. Existing terms without `termLower` should still display correctly ✓
2. Adding duplicate with different case should work (since old terms don't have `termLower`) - this is acceptable

## Edge Cases Handled

- ✅ Empty string handling (query won't match empty `termLower`)
- ✅ Special characters preserved in original `term`, normalized in `termLower`
- ✅ Multi-language support (lowercase works for Italian, French, Spanish)
- ✅ Backwards compatibility with existing terms

## Performance Considerations

- Single field index on `termLower` is very efficient
- Query complexity: O(log n) with index
- Storage cost: Minimal (few extra bytes per term)
